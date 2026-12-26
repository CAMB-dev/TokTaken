import { spawn } from 'node:child_process'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import { IngestHttpError, TokTakenIngestClient } from './client.js'
import { sanitizeTurnPayload } from './normalizer.js'
import { DiskSpoolStore } from './spool.js'
import type {
  FlushSummary,
  ReporterLogger,
  ReportTurnResult,
  ResolvedReporterConfig,
} from './types.js'

const MAX_RETRY_ATTEMPTS = 20

export interface TelemetryReporterOptions {
  config: ResolvedReporterConfig
  spool: DiskSpoolStore
  logger: ReporterLogger
  client?: TokTakenIngestClient
}

/**
 * Coordinates turn sanitization, local spool buffering, HTTP ingestion, and
 * non-blocking background flush for all harness adapters.
 */
export class TelemetryReporter {
  private readonly config: ResolvedReporterConfig
  private readonly spool: DiskSpoolStore
  private readonly logger: ReporterLogger
  private readonly client: TokTakenIngestClient

  constructor(options: TelemetryReporterOptions) {
    this.config = options.config
    this.spool = options.spool
    this.logger = options.logger
    this.client =
      options.client ??
      new TokTakenIngestClient({
        apiUrl: options.config.apiUrl,
        deviceKey: options.config.deviceKey,
        timeoutMs: options.config.timeoutMs,
      })
  }

  async enqueueTurns(turns: readonly TelemetryTurnIngestInput[]): Promise<number> {
    if (this.config.disabled || turns.length === 0) {
      return 0
    }

    let queued = 0
    for (const turn of turns) {
      if (!turn.requests || turn.requests.length === 0) continue
      const sanitized = sanitizeTurnPayload(turn)
      if (sanitized.requests.length === 0) continue
      await this.spool.enqueue(sanitized)
      queued += 1
    }
    return queued
  }

  async reportTurnSync(turn: TelemetryTurnIngestInput): Promise<ReportTurnResult> {
    if (this.config.disabled || !turn.requests || turn.requests.length === 0) {
      return { status: 'skipped', turnId: turn.turnId }
    }

    const sanitized = sanitizeTurnPayload(turn)
    if (sanitized.requests.length === 0) {
      return { status: 'skipped', turnId: sanitized.turnId }
    }

    try {
      const response = await this.client.ingestTurn(sanitized)
      this.logger.debug('Ingested turn directly', {
        turnId: response.turnId,
        duplicate: response.duplicate,
        requests: response.acceptedRequests,
      })
      return {
        status: response.duplicate ? 'duplicate' : 'sent',
        turnId: response.turnId,
      }
    } catch (error) {
      if (error instanceof IngestHttpError && !error.retryable) {
        this.logger.error('Dropped non-retryable turn payload', {
          turnId: sanitized.turnId,
          status: error.status,
          code: error.code,
          error: error.message,
        })
        return { status: 'skipped', turnId: sanitized.turnId, error: error.message }
      }

      const message = error instanceof Error ? error.message : String(error)
      await this.spool.enqueue(sanitized)
      this.logger.warn('Buffered turn into spool after transient failure', {
        turnId: sanitized.turnId,
        error: message,
      })
      return { status: 'spooled', turnId: sanitized.turnId, error: message }
    }
  }

  async flush(options: { maxItems?: number } = {}): Promise<FlushSummary> {
    const entries = await this.spool.list()
    if (entries.length === 0 || this.config.disabled) {
      return {
        sent: 0,
        duplicates: 0,
        deferred: 0,
        dropped: 0,
        remaining: entries.length,
      }
    }

    const limit = options.maxItems ?? entries.length
    let sent = 0
    let duplicates = 0
    let deferred = 0
    let dropped = 0

    for (const entry of entries.slice(0, limit)) {
      try {
        const result = await this.client.ingestTurn(entry.payload)
        await this.spool.remove(entry.id)
        if (result.duplicate) {
          duplicates += 1
        } else {
          sent += 1
        }
        this.logger.debug('Flushed spooled turn', {
          spoolId: entry.id,
          turnId: result.turnId,
          duplicate: result.duplicate,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (error instanceof IngestHttpError) {
          if (!error.retryable) {
            await this.spool.moveToDeadLetter(entry, `${error.code}: ${error.message}`)
            dropped += 1
            this.logger.error('Moved invalid turn payload to dead-letter', {
              spoolId: entry.id,
              code: error.code,
              error: error.message,
            })
            continue
          }

          if (error.authFailure) {
            // Keep pending items intact until credentials are fixed; stop hammering the server.
            deferred += 1
            this.logger.warn('Deferred spool flush due to missing or rejected device key', {
              code: error.code,
              error: error.message,
            })
            break
          }
        }

        if (entry.attempts + 1 >= MAX_RETRY_ATTEMPTS) {
          await this.spool.moveToDeadLetter(entry, `Exceeded max retries: ${message}`)
          dropped += 1
          this.logger.error('Moved turn payload to dead-letter after max retries', {
            spoolId: entry.id,
            error: message,
          })
          continue
        }

        await this.spool.updateAttempt(entry, message)
        deferred += 1
        this.logger.warn('Deferred spool flush after transient failure', {
          spoolId: entry.id,
          error: message,
        })
        // Stop draining on network/5xx outage to avoid repeated timeouts in a single flush.
        break
      }
    }

    const remaining = await this.spool.count()
    return { sent, duplicates, deferred, dropped, remaining }
  }

  /**
   * Spawns a detached background `toktaken flush` process so synchronous harness hooks
   * return immediately without blocking the user's coding agent.
   */
  spawnDetachedFlush(nodePath: string, cliEntryPath: string): void {
    if (this.config.disabled) return
    try {
      const child = spawn(nodePath, [cliEntryPath, 'flush', '--quiet'], {
        detached: true,
        stdio: 'ignore',
        env: process.env,
      })
      child.unref()
    } catch (error) {
      this.logger.warn('Failed to spawn detached background flush', {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}
