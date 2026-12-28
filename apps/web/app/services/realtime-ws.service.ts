import type { TelemetryRealtimeWsClientMessage } from '@toktaken/shared'
import * as rt from '~/lib/realtime-ws'
import { RealtimeWsScheduler } from '~/lib/realtime-ws-scheduler'

export * from '~/lib/realtime-ws'

export class RealtimeTelemetryWsManager {
  private readonly wsUrl: string
  private readonly scheduler = new RealtimeWsScheduler()
  private readonly registry = new rt.RealtimeSubscriptionRegistry()
  private ws: WebSocket | null = null
  private state: rt.RealtimeWsConnectionState = 'connecting'
  private readonly snapshotListeners = new Set<rt.RealtimeSnapshotListener>()
  private readonly statusListeners = new Set<rt.RealtimeStatusListener>()

  constructor(apiBaseUrl: string) {
    this.wsUrl = rt.resolveRealtimeWsUrl(apiBaseUrl)
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.handleVisibilityChange)
  }

  getState = (): rt.RealtimeWsConnectionState => this.state

  onSnapshot = (listener: rt.RealtimeSnapshotListener): (() => void) => {
    this.snapshotListeners.add(listener)
    return () => this.snapshotListeners.delete(listener)
  }

  onStatusChange = (listener: rt.RealtimeStatusListener): (() => void) => {
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  subscribe(target: rt.RealtimeWsTarget): () => void {
    this.scheduler.clear('grace')
    const key = this.registry.retain(target)
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.send(rt.toRealtimeScopeFrame('subscribe', target))
    } else if (!this.ws && !this.scheduler.hasPendingReconnect && !rt.isDocumentHidden()) {
      this.connect()
    }

    let active = true
    return () => {
      if (!active) return
      active = false
      if (!this.registry.release(key)) return
      this.send(rt.toRealtimeScopeFrame('unsubscribe', target))
      if (this.registry.size === 0) {
        this.scheduler.scheduleGraceClose(() => {
          if (this.registry.size > 0) return
          this.scheduler.clear('reconnect')
          this.scheduler.resetBackoff()
          this.closeSocket()
        })
      }
    }
  }

  reconnect(): void {
    this.scheduler.clear('reconnect')
    this.scheduler.clear('grace')
    this.scheduler.resetBackoff()
    if (this.registry.size === 0 || rt.isDocumentHidden()) return
    if (this.ws?.readyState === WebSocket.OPEN) return this.sendAllSubscriptions()
    this.closeSocket()
    this.connect()
  }

  private connect(): void {
    if (typeof WebSocket === 'undefined' || this.ws || rt.isDocumentHidden() || !this.registry.size) return
    if (this.state !== 'fallback') this.setState('connecting')
    let socket: WebSocket
    try {
      socket = new WebSocket(this.wsUrl)
    } catch {
      this.setState('fallback')
      return this.retryConnect()
    }
    this.ws = socket
    let delivered = false

    socket.onopen = () => {
      if (this.ws !== socket) return
      this.sendAllSubscriptions()
      if (!rt.isDocumentHidden()) this.startPing()
    }
    socket.onmessage = (event) => {
      if (this.ws !== socket) return
      const msg = rt.parseRealtimeServerMessage(event.data)
      if (msg?.type === 'snapshot') {
        delivered = true
        this.scheduler.resetBackoff()
        for (const listener of this.snapshotListeners) listener(msg)
        this.setState('connected')
      } else if (msg?.type === 'error' && !delivered) {
        this.setState('fallback')
      }
    }
    socket.onclose = () => {
      if (this.ws !== socket) return
      this.ws = null
      this.scheduler.stopPing()
      this.setState(!delivered ? 'fallback' : this.state === 'connected' ? 'connecting' : this.state)
      if (this.registry.size > 0 && !rt.isDocumentHidden()) this.retryConnect()
    }
  }

  private readonly handleVisibilityChange = (): void => {
    if (rt.isDocumentHidden()) {
      this.scheduler.stopPing()
      this.scheduler.clear('reconnect')
      if (this.ws) this.scheduler.scheduleHiddenClose(() => this.closeSocket())
      return
    }
    this.scheduler.clear('hidden')
    if (this.ws?.readyState === WebSocket.OPEN) this.startPing()
    else if (!this.ws && this.registry.size > 0) this.reconnect()
  }

  private retryConnect = (): void => this.scheduler.scheduleReconnect(() => this.registry.size > 0 && this.connect())
  private startPing = (): void => this.scheduler.resetPing(() => this.send({ type: 'ping', ts: Date.now() }))
  private sendAllSubscriptions = (): void => this.registry.targets().forEach((t) => this.send(rt.toRealtimeScopeFrame('subscribe', t)))

  private closeSocket(): void {
    this.scheduler.stopPing()
    this.scheduler.clear('hidden')
    const socket = this.ws
    this.ws = null
    rt.detachAndCloseWebSocket(socket)
  }

  private send = (msg: TelemetryRealtimeWsClientMessage): void => {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg))
  }

  private setState(next: rt.RealtimeWsConnectionState): void {
    if (this.state !== next) {
      this.state = next
      this.statusListeners.forEach((fn) => fn(next))
    }
  }
}

const managers = new Map<string, RealtimeTelemetryWsManager>()
export function getRealtimeTelemetryWsManager(apiBaseUrl: string): RealtimeTelemetryWsManager {
  const key = rt.resolveRealtimeWsUrl(apiBaseUrl)
  if (!managers.has(key)) managers.set(key, new RealtimeTelemetryWsManager(apiBaseUrl))
  return managers.get(key) as RealtimeTelemetryWsManager
}
