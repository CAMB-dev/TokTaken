import crypto from 'node:crypto'
import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import type { SpoolEntry } from './types.js'

const MAX_SPOOL_FILES = 1_000

export interface SpoolStoreOptions {
  spoolDir: string
  deadLetterDir: string
  maxEntries?: number
}

/**
 * Atomic disk-backed spool for offline buffering and retries.
 * Each turn is stored as an individual JSON file sorted chronologically by filename.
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

  async enqueue(payload: TelemetryTurnIngestInput): Promise<SpoolEntry> {
    await mkdir(this.spoolDir, { recursive: true, mode: 0o700 })

    const now = new Date()
    const hash = crypto
      .createHash('sha256')
      .update(`${payload.harness}:${payload.sessionId}:${payload.turnId}`)
      .digest('hex')
      .slice(0, 16)
    const id = `${now.getTime().toString().padStart(14, '0')}-${hash}`

    // Avoid duplicating an identical turn already waiting in the spool.
    const existingFiles = await this.listFiles()
    const existingSameTurn = existingFiles.find((file) => file.endsWith(`-${hash}.json`))
    if (existingSameTurn) {
      const existing = await this.readEntryFile(existingSameTurn)
      if (existing) return existing
    }

    const entry: SpoolEntry = {
      id,
      harness: payload.harness,
      createdAt: now.toISOString(),
      attempts: 0,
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
