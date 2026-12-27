import crypto from 'node:crypto'
import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import type { SpoolEntry, SpoolTargetDelivery } from './types.js'

const MAX_SPOOL_FILES = 1_000

export interface SpoolStoreOptions {
  spoolDir: string
  deadLetterDir: string
  maxEntries?: number
}

export interface SpoolEnqueueOptions {
  /** Target upstream names that should receive this turn. */
  targetUpstreams?: readonly string[]
  /** Optional pre-seeded per-upstream delivery states (e.g. partial sync delivery). */
  deliveries?: Record<string, SpoolTargetDelivery>
}

/**
 * Atomic disk-backed spool for offline buffering and retries.
 * Each turn is stored as an individual JSON file sorted chronologically by filename.
 * Supports per-upstream delivery tracking so multi-upstream reporting isolates
 * retries and failures across targets without duplicating payloads on disk.
 */
export class DiskSpoolStore {
  private readonly spoolDir: string
  private readonly deadLetterDir: string
  private readonly maxEntries: number

  constructor(options: SpoolStoreOptions) {
    this.spoolDir = options.spoolDir
    this.deadLetterDir = options.deadLetterDir
    this.maxEntries = options.maxEntries ?? MAX_SPOOL_FILES
  }

  async enqueue(
    payload: TelemetryTurnIngestInput,
    options: SpoolEnqueueOptions = {}
  ): Promise<SpoolEntry> {
    await mkdir(this.spoolDir, { recursive: true, mode: 0o700 })

    const now = new Date()
    const hash = crypto
      .createHash('sha256')
      .update(`${payload.harness}:${payload.sessionId}:${payload.turnId}`)
      .digest('hex')
      .slice(0, 16)
    const id = `${now.getTime().toString().padStart(14, '0')}-${hash}`

    const initialDeliveries = buildInitialDeliveries(options)

    // Avoid duplicating an identical turn already waiting in the spool, while merging
    // any newly targeted upstreams into its delivery map.
    const existingFiles = await this.listFiles()
    const existingSameTurn = existingFiles.find((file) => file.endsWith(`-${hash}.json`))
    if (existingSameTurn) {
      const existing = await this.readEntryFile(existingSameTurn)
      if (existing) {
        if (initialDeliveries && existing.deliveries) {
          let mergedChanged = false
          const mergedDeliveries: Record<string, SpoolTargetDelivery> = {
            ...existing.deliveries,
          }
          for (const [name, state] of Object.entries(initialDeliveries)) {
            if (!mergedDeliveries[name]) {
              mergedDeliveries[name] = state
              mergedChanged = true
            }
          }
          if (mergedChanged) {
            const updated: SpoolEntry = { ...existing, deliveries: mergedDeliveries }
            await this.writeAtomic(path.join(this.spoolDir, `${existing.id}.json`), updated)
            return updated
          }
        }
        return existing
      }
    }

    const entry: SpoolEntry = {
      id,
      harness: payload.harness,
      createdAt: now.toISOString(),
      attempts: 0,
      ...(initialDeliveries ? { deliveries: initialDeliveries } : {}),
      payload,
    }

    await this.writeAtomic(path.join(this.spoolDir, `${id}.json`), entry)
    await this.enforceCap()
    return entry
  }

  async list(): Promise<SpoolEntry[]> {
    const files = await this.listFiles()
    const entries: SpoolEntry[] = []
    for (const file of files) {
      const entry = await this.readEntryFile(file)
      if (entry) {
        entries.push(entry)
      }
    }
    return entries
  }

  async count(): Promise<number> {
    const files = await this.listFiles()
    return files.length
  }

  /**
   * Counts pending spooled turns per upstream name.
   * Legacy entries without an explicit `deliveries` map count as pending for every upstream.
   */
  async countPendingByUpstream(upstreamNames: readonly string[]): Promise<Record<string, number>> {
    const counts: Record<string, number> = {}
    for (const name of upstreamNames) {
      counts[name] = 0
    }
    if (upstreamNames.length === 0) return counts

    const entries = await this.list()
    for (const entry of entries) {
      for (const name of upstreamNames) {
        if (isPendingForUpstream(entry, name)) {
          counts[name] = (counts[name] ?? 0) + 1
        }
      }
    }
    return counts
  }

  async updateEntry(entry: SpoolEntry): Promise<SpoolEntry> {
    await this.writeAtomic(path.join(this.spoolDir, `${entry.id}.json`), entry)
    return entry
  }

  async updateAttempt(entry: SpoolEntry, errorMessage: string): Promise<SpoolEntry> {
    const updated: SpoolEntry = {
      ...entry,
      attempts: entry.attempts + 1,
      lastAttemptAt: new Date().toISOString(),
      lastError: errorMessage.slice(0, 500),
    }
    await this.writeAtomic(path.join(this.spoolDir, `${entry.id}.json`), updated)
    return updated
  }

  async remove(id: string): Promise<void> {
    await unlink(path.join(this.spoolDir, `${id}.json`)).catch(() => undefined)
  }

  async moveToDeadLetter(entry: SpoolEntry, reason: string): Promise<void> {
    await mkdir(this.deadLetterDir, { recursive: true, mode: 0o700 })
    const failed: SpoolEntry = {
      ...entry,
      attempts: entry.attempts + 1,
      lastAttemptAt: new Date().toISOString(),
      lastError: reason.slice(0, 500),
    }
    await this.writeAtomic(path.join(this.deadLetterDir, `${entry.id}.json`), failed)
    await this.remove(entry.id)
  }

  /**
   * Writes a per-upstream dead-letter record without deleting the active spool entry,
   * allowing sibling upstreams to finish delivering the same turn independently.
   */
  async writeDeadLetterForUpstream(
    entry: SpoolEntry,
    upstreamName: string,
    reason: string,
    useSuffix = true
  ): Promise<void> {
    await mkdir(this.deadLetterDir, { recursive: true, mode: 0o700 })
    const safeName = upstreamName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const filename = useSuffix ? `${entry.id}.${safeName}.json` : `${entry.id}.json`
    const payload = {
      ...entry,
      failedUpstream: upstreamName,
      lastAttemptAt: new Date().toISOString(),
      lastError: reason.slice(0, 500),
    }
    await this.writeAtomicRaw(path.join(this.deadLetterDir, filename), payload)
  }

  private async listFiles(): Promise<string[]> {
    try {
      const entries = await readdir(this.spoolDir)
      return entries.filter((name) => name.endsWith('.json')).sort()
    } catch {
      return []
    }
  }

  private async readEntryFile(filename: string): Promise<SpoolEntry | null> {
    try {
      const raw = await readFile(path.join(this.spoolDir, filename), 'utf8')
      const parsed = JSON.parse(raw) as SpoolEntry
      if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.payload) {
        return null
      }
      return parsed
    } catch {
      return null
    }
  }

  private async writeAtomic(filePath: string, data: SpoolEntry): Promise<void> {
    await this.writeAtomicRaw(filePath, data)
  }

  private async writeAtomicRaw(filePath: string, data: unknown): Promise<void> {
    const tempPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
    await writeFile(tempPath, `${JSON.stringify(data)}\n`, { encoding: 'utf8', mode: 0o600 })
    await rename(tempPath, filePath)
  }

  private async enforceCap(): Promise<void> {
    const files = await this.listFiles()
    if (files.length <= this.maxEntries) return
    const excess = files.slice(0, files.length - this.maxEntries)
    for (const file of excess) {
      await unlink(path.join(this.spoolDir, file)).catch(() => undefined)
    }
  }
}

export function isPendingForUpstream(entry: SpoolEntry, upstreamName: string): boolean {
  if (!entry.deliveries) return true
  const state = entry.deliveries[upstreamName]
  return Boolean(state && state.status === 'pending')
}

function buildInitialDeliveries(
  options: SpoolEnqueueOptions
): Record<string, SpoolTargetDelivery> | undefined {
  if (options.deliveries && Object.keys(options.deliveries).length > 0) {
    return { ...options.deliveries }
  }
  if (!options.targetUpstreams || options.targetUpstreams.length === 0) {
    return undefined
  }
  const map: Record<string, SpoolTargetDelivery> = {}
  for (const name of options.targetUpstreams) {
    if (!name) continue
    map[name] = { status: 'pending', attempts: 0 }
  }
  return Object.keys(map).length > 0 ? map : undefined
}
