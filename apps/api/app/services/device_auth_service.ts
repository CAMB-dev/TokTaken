import { inject } from '@adonisjs/core'
import type { DeviceKind } from '@toktaken/shared'
import DeviceKeyGenerator from '#auth/device/device_key_generator'
import type { AuthenticatedDeviceContext } from '#dtos/device_dto'
import { InvalidDeviceKeyException } from '#exceptions/device_exception'
import DeviceRepository from '#repositories/device_repository'

const BEARER_HEADER_PATTERN = /^Bearer\s+(.+)$/i
const VALID_DEVICE_KINDS: ReadonlySet<DeviceKind> = new Set([
  'desktop',
  'mac',
  'server',
  'vm',
  'other',
])

export const DEFAULT_DEVICE_AUTH_CACHE_TTL_MS = 60_000
export const DEFAULT_DEVICE_LAST_SEEN_THROTTLE_MS = 60_000
export const DEFAULT_DEVICE_AUTH_CACHE_MAX_ENTRIES = 5_000

export interface InvalidateDeviceOptions {
  disconnectSockets?: boolean
}

export type DeviceInvalidatedListener = (
  deviceId: string,
  options: { disconnectSockets: boolean }
) => void

export interface DeviceAuthCacheConfig {
  ttlMs?: number
  touchIntervalMs?: number
  maxEntries?: number
}

interface CachedDeviceAuthEntry {
  keyHash: string
  expiresAtMs: number
  context: AuthenticatedDeviceContext
}

@inject()
export default class DeviceAuthService {
  readonly #cacheByKeyHash = new Map<string, CachedDeviceAuthEntry>()
  readonly #keyHashesByDeviceId = new Map<string, Set<string>>()
  readonly #lastTouchedAtByDeviceId = new Map<string, number>()
  readonly #invalidatedListeners = new Set<DeviceInvalidatedListener>()

  #ttlMs = DEFAULT_DEVICE_AUTH_CACHE_TTL_MS
  #touchIntervalMs = DEFAULT_DEVICE_LAST_SEEN_THROTTLE_MS
  #maxEntries = DEFAULT_DEVICE_AUTH_CACHE_MAX_ENTRIES

  constructor(
    private readonly deviceRepository: DeviceRepository,
    private readonly keyGenerator: DeviceKeyGenerator
  ) {}

  configureCache(config: DeviceAuthCacheConfig): void {
    if (typeof config.ttlMs === 'number' && config.ttlMs >= 0) {
      this.#ttlMs = Math.trunc(config.ttlMs)
    }
    if (typeof config.touchIntervalMs === 'number' && config.touchIntervalMs >= 0) {
      this.#touchIntervalMs = Math.trunc(config.touchIntervalMs)
    }
    if (typeof config.maxEntries === 'number' && config.maxEntries >= 1) {
      this.#maxEntries = Math.trunc(config.maxEntries)
      this.#enforceMaxEntries()
    }
  }

  extractKeyFromHeaders(
    authorizationHeader?: string | null,
    deviceKeyHeader?: string | null
  ): string | null {
    if (authorizationHeader) {
      const match = BEARER_HEADER_PATTERN.exec(authorizationHeader.trim())
      const bearerToken = match?.[1]?.trim()
      if (bearerToken) {
        return bearerToken
      }
    }

    const directKey = deviceKeyHeader?.trim()
    return directKey && directKey.length > 0 ? directKey : null
  }

  async authenticate(
    rawKey: string | null | undefined,
    clientIp?: string | null,
    nowMs = Date.now()
  ): Promise<AuthenticatedDeviceContext> {
    const normalizedKey = rawKey?.trim()
    if (!normalizedKey || !this.keyGenerator.isValidKeyFormat(normalizedKey)) {
      throw new InvalidDeviceKeyException()
    }

    const keyHash = this.keyGenerator.hashKey(normalizedKey)
    const cached = this.#cacheByKeyHash.get(keyHash)

    if (cached) {
      if (nowMs < cached.expiresAtMs) {
        if (!this.keyGenerator.verifyKeyHash(normalizedKey, cached.keyHash)) {
          throw new InvalidDeviceKeyException()
        }

        // Refresh LRU position on cache hit
        this.#cacheByKeyHash.delete(keyHash)
        this.#cacheByKeyHash.set(keyHash, cached)

        // Best-effort, non-blocking throttled touch on cache hit
        if (this.#shouldTouchLastSeen(cached.context.deviceId, nowMs)) {
          this.#recordTouched(cached.context.deviceId, nowMs)
          void this.deviceRepository
            .touchLastSeen(cached.context.deviceId, clientIp ?? null)
            .catch(() => {
              // Best-effort heartbeat timestamp update should never fail authentication.
            })
        }

        return { ...cached.context }
      }

      this.#deleteCacheEntry(keyHash, cached.context.deviceId)
    }

    const device = await this.deviceRepository.findByKeyHash(keyHash)

    if (!device || !this.keyGenerator.verifyKeyHash(normalizedKey, device.keyHash)) {
      throw new InvalidDeviceKeyException()
    }

    if (device.status !== 'active' || device.revokedAt !== null) {
      throw new InvalidDeviceKeyException('Device key has been revoked.')
    }

    if (this.#shouldTouchLastSeen(device.id, nowMs)) {
      this.#recordTouched(device.id, nowMs)
      try {
        await this.deviceRepository.touchLastSeen(device.id, clientIp ?? null)
      } catch {
        // Best-effort heartbeat timestamp update should not block device authentication.
      }
    }

    const organizationId = device.organizationId ?? null
    const scopeType = organizationId === null ? 'personal' : 'organization'
    const scopeId = organizationId === null ? String(device.ownerUserId) : String(organizationId)

    const context: AuthenticatedDeviceContext = {
      deviceId: device.id,
      ownerUserId: device.ownerUserId,
      organizationId,
      scopeType,
      scopeId,
      name: device.name,
      kind: VALID_DEVICE_KINDS.has(device.kind as DeviceKind)
        ? (device.kind as DeviceKind)
        : 'other',
    }

    if (this.#ttlMs > 0) {
      this.#setCacheEntry(keyHash, {
        keyHash: device.keyHash,
        expiresAtMs: nowMs + this.#ttlMs,
        context,
      })
    }

    return { ...context }
  }

  invalidateDevice(deviceId: string, options: InvalidateDeviceOptions = {}): void {
    const disconnectSockets = options.disconnectSockets ?? true
    const hashes = this.#keyHashesByDeviceId.get(deviceId)

    if (hashes) {
      for (const hash of hashes) {
        this.#cacheByKeyHash.delete(hash)
      }
      this.#keyHashesByDeviceId.delete(deviceId)
    }

    if (disconnectSockets) {
      this.#lastTouchedAtByDeviceId.delete(deviceId)
    }

    for (const listener of this.#invalidatedListeners) {
      try {
        listener(deviceId, { disconnectSockets })
      } catch {
        // Listener errors must never disrupt device management operations.
      }
    }
  }

  onDeviceInvalidated(listener: DeviceInvalidatedListener): () => void {
    this.#invalidatedListeners.add(listener)
    return () => {
      this.#invalidatedListeners.delete(listener)
    }
  }

  clearCache(): void {
    this.#cacheByKeyHash.clear()
    this.#keyHashesByDeviceId.clear()
    this.#lastTouchedAtByDeviceId.clear()
  }

  get cacheSize(): number {
    return this.#cacheByKeyHash.size
  }

  #shouldTouchLastSeen(deviceId: string, nowMs: number): boolean {
    const lastTouchedAt = this.#lastTouchedAtByDeviceId.get(deviceId)
    return lastTouchedAt === undefined || nowMs - lastTouchedAt >= this.#touchIntervalMs
  }

  #recordTouched(deviceId: string, nowMs: number): void {
    this.#lastTouchedAtByDeviceId.delete(deviceId)
    this.#lastTouchedAtByDeviceId.set(deviceId, nowMs)
    while (this.#lastTouchedAtByDeviceId.size > this.#maxEntries) {
      const oldestDeviceId = this.#lastTouchedAtByDeviceId.keys().next().value
      if (oldestDeviceId === undefined) {
        break
      }
      this.#lastTouchedAtByDeviceId.delete(oldestDeviceId)
    }
  }

  #setCacheEntry(keyHash: string, entry: CachedDeviceAuthEntry): void {
    const existing = this.#cacheByKeyHash.get(keyHash)
    if (existing) {
      this.#deleteCacheEntry(keyHash, existing.context.deviceId)
    }

    this.#cacheByKeyHash.set(keyHash, entry)
    let hashes = this.#keyHashesByDeviceId.get(entry.context.deviceId)
    if (!hashes) {
      hashes = new Set<string>()
      this.#keyHashesByDeviceId.set(entry.context.deviceId, hashes)
    }
    hashes.add(keyHash)

    this.#enforceMaxEntries()
  }

  #deleteCacheEntry(keyHash: string, deviceId: string): void {
    this.#cacheByKeyHash.delete(keyHash)
    const hashes = this.#keyHashesByDeviceId.get(deviceId)
    if (hashes) {
      hashes.delete(keyHash)
      if (hashes.size === 0) {
        this.#keyHashesByDeviceId.delete(deviceId)
      }
    }
  }

  #enforceMaxEntries(): void {
    while (this.#cacheByKeyHash.size > this.#maxEntries) {
      const oldestKeyHash = this.#cacheByKeyHash.keys().next().value
      if (oldestKeyHash === undefined) {
        break
      }
      const oldestEntry = this.#cacheByKeyHash.get(oldestKeyHash)
      this.#deleteCacheEntry(oldestKeyHash, oldestEntry?.context.deviceId ?? '')
    }
  }
}
