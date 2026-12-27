import { spawn } from 'node:child_process'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import { IngestHttpError, TokTakenIngestClient } from './client.js'
import { DEFAULT_UPSTREAM_NAME, normalizeUpstreamName } from './config.js'
import { sanitizeTurnPayload } from './normalizer.js'
import { DiskSpoolStore, isPendingForUpstream } from './spool.js'
import type {
  FlushSummary,
  ReporterLogger,
  ReportTurnResult,
  ResolvedReporterConfig,
  ResolvedUpstreamConfig,
  SpoolEntry,
  SpoolTargetDelivery,
  UpstreamFlushSummary,
} from './types.js'

const MAX_RETRY_ATTEMPTS = 20

export interface TelemetryReporterOptions {
  config: ResolvedReporterConfig
  spool: DiskSpoolStore
  logger: ReporterLogger
  /** Legacy single-upstream client override (bound to the primary upstream). */
  client?: TokTakenIngestClient
  /** Optional per-upstream client map keyed by upstream name. */
  clients?: Record<string, TokTakenIngestClient>
  /** Optional custom fetch implementation used when constructing upstream clients. */
  fetchImpl?: typeof fetch
}

export interface EnqueueTurnsOptions {
  /** Restrict enqueued turns to specific upstream name(s) instead of all enabled upstreams. */
  targetUpstreams?: readonly string[]
}

export interface FlushOptions {
  maxItems?: number
  /** Optionally flush only a single named upstream. */
  upstream?: string
}

/**
 * Coordinates turn sanitization, local spool buffering, multi-upstream fan-out
 * HTTP ingestion with per-upstream failure isolation, and non-blocking background flush.
 */
export class TelemetryReporter {
  private readonly config: ResolvedReporterConfig
  private readonly spool: DiskSpoolStore
  private readonly logger: ReporterLogger
  private readonly allUpstreams: ResolvedUpstreamConfig[]
  private readonly clientByUpstream: Map<string, TokTakenIngestClient>

  constructor(options: TelemetryReporterOptions) {
    this.config = options.config
    this.spool = options.spool
    this.logger = options.logger
    this.allUpstreams = resolveConfiguredUpstreams(options.config)
    this.clientByUpstream = new Map()

    const primaryName =
      this.allUpstreams.find((u) => u.primary)?.name ??
      this.allUpstreams[0]?.name ??
      DEFAULT_UPSTREAM_NAME

    for (const upstream of this.allUpstreams) {
      const injected =
        options.clients?.[upstream.name] ??
        (options.client && (this.allUpstreams.length === 1 || upstream.name === primaryName)
          ? options.client
          : undefined)

      this.clientByUpstream.set(
        upstream.name,
        injected ??
          new TokTakenIngestClient({
            apiUrl: upstream.apiUrl,
            deviceKey: upstream.deviceKey,
            timeoutMs: upstream.timeoutMs,
            ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
          })
      )
    }
  }

  getEnabledUpstreams(): ResolvedUpstreamConfig[] {
    return this.allUpstreams.filter((u) => u.enabled)
  }

  async enqueueTurns(
    turns: readonly TelemetryTurnIngestInput[],
    options: EnqueueTurnsOptions = {}
  ): Promise<number> {
    if (this.config.disabled || turns.length === 0) {
      return 0
    }

    const targets = this.resolveTargetUpstreamNames(options.targetUpstreams)
    if (targets.length === 0) {
      return 0
    }

    let queued = 0
    for (const turn of turns) {
      if (!turn.requests || turn.requests.length === 0) continue
      const sanitized = sanitizeTurnPayload(turn)
      if (sanitized.requests.length === 0) continue
      await this.spool.enqueue(sanitized, { targetUpstreams: targets })
      queued += 1
    }
    return queued
  }

  async reportTurnSync(turn: TelemetryTurnIngestInput): Promise<ReportTurnResult> {
    if (this.config.disabled || !turn.requests || turn.requests.length === 0) {
      return { status: 'skipped', turnId: turn.turnId }
    }

    const enabled = this.getEnabledUpstreams()
    if (enabled.length === 0) {
      return { status: 'skipped', turnId: turn.turnId }
    }

    const sanitized = sanitizeTurnPayload(turn)
    if (sanitized.requests.length === 0) {
      return { status: 'skipped', turnId: sanitized.turnId }
    }

    const nowIso = new Date().toISOString()
    const deliveries: Record<string, SpoolTargetDelivery> = {}
    let anySent = false
    let anyDuplicate = false
    let anyTransient = false
    let firstError: string | undefined

    await Promise.all(
      enabled.map(async (upstream) => {
        const client = this.clientByUpstream.get(upstream.name)!
        try {
          const response = await client.ingestTurn(sanitized)
          deliveries[upstream.name] = {
            status: response.duplicate ? 'duplicate' : 'sent',
            attempts: 1,
            lastAttemptAt: nowIso,
          }
          if (response.duplicate) {
            anyDuplicate = true
          } else {
            anySent = true
          }
          this.logger.debug('Ingested turn directly', {
            upstream: upstream.name,
            turnId: response.turnId,
            duplicate: response.duplicate,
            requests: response.acceptedRequests,
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          firstError ??= message

          if (error instanceof IngestHttpError && !error.retryable) {
            deliveries[upstream.name] = {
              status: 'dropped',
              attempts: 1,
              lastAttemptAt: nowIso,
              lastError: `${error.code}: ${error.message}`.slice(0, 500),
            }
            this.logger.error('Dropped non-retryable turn payload', {
              upstream: upstream.name,
              turnId: sanitized.turnId,
              status: error.status,
              code: error.code,
              error: error.message,
            })
            return
          }

          anyTransient = true
          deliveries[upstream.name] = {
            status: 'pending',
            attempts: 1,
            lastAttemptAt: nowIso,
            lastError: message.slice(0, 500),
          }
          this.logger.warn('Buffered turn into spool after transient failure', {
            upstream: upstream.name,
            turnId: sanitized.turnId,
            error: message,
          })
        }
      })
    )

    if (anyTransient) {
      await this.spool.enqueue(sanitized, { deliveries })
      return {
        status: 'spooled',
        turnId: sanitized.turnId,
        ...(firstError ? { error: firstError } : {}),
      }
    }

    if (anySent) {
      return { status: 'sent', turnId: sanitized.turnId }
    }
    if (anyDuplicate) {
      return { status: 'duplicate', turnId: sanitized.turnId }
    }
    return {
      status: 'skipped',
      turnId: sanitized.turnId,
      ...(firstError ? { error: firstError } : {}),
    }
  }

  async flush(options: FlushOptions = {}): Promise<FlushSummary> {
    const targetUpstreams = this.resolveFlushUpstreams(options.upstream)
    const entries = await this.spool.list()

    if (entries.length === 0 || this.config.disabled || targetUpstreams.length === 0) {
      const pendingByUpstream = await this.spool.countPendingByUpstream(
        targetUpstreams.map((u) => u.name)
      )
      return {
        sent: 0,
        duplicates: 0,
        deferred: 0,
        dropped: 0,
        remaining: entries.length,
        upstreams: targetUpstreams.map((u) => ({
          name: u.name,
          apiUrl: u.apiUrl,
          sent: 0,
          duplicates: 0,
          deferred: 0,
          dropped: 0,
          remaining: pendingByUpstream[u.name] ?? 0,
        })),
      }
    }

    const configuredNames = new Set(this.allUpstreams.map((u) => u.name))
    const enabledNames = this.getEnabledUpstreams().map((u) => u.name)
    const limit = options.maxItems ?? entries.length
    const isMultiUpstream = this.allUpstreams.length > 1

    const statsByUpstream = new Map<string, UpstreamFlushSummary>()
    for (const upstream of targetUpstreams) {
      statsByUpstream.set(upstream.name, {
        name: upstream.name,
        apiUrl: upstream.apiUrl,
        sent: 0,
        duplicates: 0,
        deferred: 0,
        dropped: 0,
        remaining: 0,
      })
    }

    // Per-upstream circuit breaker: if one upstream hits auth failure or network outage,
    // stop sending further turns to THAT upstream in this flush while healthy upstreams keep draining.
    const abortedUpstreams = new Set<string>()
    let processedCount = 0

    for (const entry of entries) {
      if (processedCount >= limit) break

      // Materialize legacy entries (without explicit `deliveries`) against all currently enabled upstreams.
      const deliveries: Record<string, SpoolTargetDelivery> = entry.deliveries
        ? cloneDeliveries(entry.deliveries)
        : Object.fromEntries(
            enabledNames.map((name) => [
              name,
              {
                status: 'pending' as const,
                attempts: entry.attempts,
                ...(entry.lastAttemptAt ? { lastAttemptAt: entry.lastAttemptAt } : {}),
                ...(entry.lastError ? { lastError: entry.lastError } : {}),
              },
            ])
          )

      // Determine which selected upstreams still need delivery and haven't tripped their circuit breaker.
      const dueUpstreams = targetUpstreams.filter(
        (u) => !abortedUpstreams.has(u.name) && deliveries[u.name]?.status === 'pending'
      )

      if (dueUpstreams.length === 0) {
        // Clean up orphaned entries whose only pending targets were removed from config.
        if (!hasActivePendingDelivery(deliveries, configuredNames)) {
          await this.spool.remove(entry.id)
        }
        continue
      }

      processedCount += 1
      let mutated = !entry.deliveries
      let maxAttempts = entry.attempts
      let latestAttemptAt = entry.lastAttemptAt
      let latestError = entry.lastError

      await Promise.all(
        dueUpstreams.map(async (upstream) => {
          const client = this.clientByUpstream.get(upstream.name)!
          const stats = statsByUpstream.get(upstream.name)!
          const currentState = deliveries[upstream.name] ?? {
            status: 'pending' as const,
            attempts: 0,
          }
          const nowIso = new Date().toISOString()

          try {
            const result = await client.ingestTurn(entry.payload)
            deliveries[upstream.name] = {
              status: result.duplicate ? 'duplicate' : 'sent',
              attempts: currentState.attempts + 1,
              lastAttemptAt: nowIso,
            }
            mutated = true
            if (result.duplicate) {
              stats.duplicates += 1
            } else {
              stats.sent += 1
            }
            this.logger.debug('Flushed spooled turn', {
              upstream: upstream.name,
              spoolId: entry.id,
              turnId: result.turnId,
              duplicate: result.duplicate,
            })
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            const nextAttempts = currentState.attempts + 1
            maxAttempts = Math.max(maxAttempts, nextAttempts)
            latestAttemptAt = nowIso
            latestError = message.slice(0, 500)

            if (error instanceof IngestHttpError) {
              if (!error.retryable) {
                const reason = `${error.code}: ${error.message}`
                await this.spool.writeDeadLetterForUpstream(
                  entry,
                  upstream.name,
                  reason,
                  isMultiUpstream
                )
                deliveries[upstream.name] = {
                  status: 'dropped',
                  attempts: nextAttempts,
                  lastAttemptAt: nowIso,
                  lastError: reason.slice(0, 500),
                }
                mutated = true
                stats.dropped += 1
                this.logger.error('Moved invalid turn payload to dead-letter', {
                  upstream: upstream.name,
                  spoolId: entry.id,
                  code: error.code,
                  error: error.message,
                })
                return
              }

              if (error.authFailure) {
                // Keep pending items intact until credentials are fixed; stop hammering this upstream.
                stats.deferred += 1
                abortedUpstreams.add(upstream.name)
                this.logger.warn('Deferred spool flush due to missing or rejected device key', {
                  upstream: upstream.name,
                  code: error.code,
                  error: error.message,
                })
                return
              }
            }

            if (nextAttempts >= MAX_RETRY_ATTEMPTS) {
              const reason = `Exceeded max retries: ${message}`
              await this.spool.writeDeadLetterForUpstream(
                entry,
                upstream.name,
                reason,
                isMultiUpstream
              )
              deliveries[upstream.name] = {
                status: 'dropped',
                attempts: nextAttempts,
                lastAttemptAt: nowIso,
                lastError: reason.slice(0, 500),
              }
              mutated = true
              stats.dropped += 1
              this.logger.error('Moved turn payload to dead-letter after max retries', {
                upstream: upstream.name,
                spoolId: entry.id,
                error: message,
              })
              return
            }

            deliveries[upstream.name] = {
              status: 'pending',
              attempts: nextAttempts,
              lastAttemptAt: nowIso,
              lastError: message.slice(0, 500),
            }
            mutated = true
            stats.deferred += 1
            abortedUpstreams.add(upstream.name)
            this.logger.warn('Deferred spool flush after transient failure', {
              upstream: upstream.name,
              spoolId: entry.id,
              error: message,
            })
          }
        })
      )

      if (!hasActivePendingDelivery(deliveries, configuredNames)) {
        await this.spool.remove(entry.id)
      } else if (mutated) {
        const updatedEntry: SpoolEntry = {
          ...entry,
          attempts: maxAttempts,
          ...(latestAttemptAt ? { lastAttemptAt: latestAttemptAt } : {}),
          ...(latestError ? { lastError: latestError } : {}),
          deliveries,
        }
        await this.spool.updateEntry(updatedEntry)
      }

      if (abortedUpstreams.size >= targetUpstreams.length) {
        break
      }
    }

    const remainingTotal = await this.spool.count()
    const pendingByUpstream = await this.spool.countPendingByUpstream(
      targetUpstreams.map((u) => u.name)
    )

    let sent = 0
    let duplicates = 0
    let deferred = 0
    let dropped = 0
    const upstreamSummaries: UpstreamFlushSummary[] = []

    for (const upstream of targetUpstreams) {
      const stats = statsByUpstream.get(upstream.name)!
      stats.remaining = pendingByUpstream[upstream.name] ?? 0
      sent += stats.sent
      duplicates += stats.duplicates
      deferred += stats.deferred
      dropped += stats.dropped
      upstreamSummaries.push(stats)
    }

    return {
      sent,
      duplicates,
      deferred,
      dropped,
      remaining: remainingTotal,
      upstreams: upstreamSummaries,
    }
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

  private resolveTargetUpstreamNames(explicit?: readonly string[]): string[] {
    if (!explicit || explicit.length === 0) {
      return this.getEnabledUpstreams().map((u) => u.name)
    }
    const out: string[] = []
    for (const raw of explicit) {
      const name = normalizeUpstreamName(raw)
      if (!name) {
        throw new Error(`Invalid upstream name "${raw}".`)
      }
      const found = this.allUpstreams.find((u) => u.name === name)
      if (!found) {
        const known = this.allUpstreams.map((u) => u.name).join(', ')
        throw new Error(`Unknown upstream "${name}". Configured upstreams: ${known || '(none)'}`)
      }
      if (!found.enabled) {
        throw new Error(
          `Upstream "${name}" is disabled. Run \`toktaken upstream enable ${name}\` first.`
        )
      }
      if (!out.includes(name)) {
        out.push(name)
      }
    }
    return out
  }

  private resolveFlushUpstreams(explicit?: string): ResolvedUpstreamConfig[] {
    if (!explicit) {
      return this.getEnabledUpstreams()
    }
    const name = normalizeUpstreamName(explicit)
    if (!name) {
      throw new Error(`Invalid upstream name "${explicit}".`)
    }
    const found = this.allUpstreams.find((u) => u.name === name)
    if (!found) {
      const known = this.allUpstreams.map((u) => u.name).join(', ')
      throw new Error(`Unknown upstream "${name}". Configured upstreams: ${known || '(none)'}`)
    }
    if (!found.enabled) {
      throw new Error(
        `Upstream "${name}" is disabled. Run \`toktaken upstream enable ${name}\` first.`
      )
    }
    return [found]
  }
}

function resolveConfiguredUpstreams(config: ResolvedReporterConfig): ResolvedUpstreamConfig[] {
  if (Array.isArray(config.upstreams) && config.upstreams.length > 0) {
    return config.upstreams
  }
  return [
    {
      name: DEFAULT_UPSTREAM_NAME,
      apiUrl: config.apiUrl,
      deviceKey: config.deviceKey,
      enabled: true,
      timeoutMs: config.timeoutMs,
      source: config.sources.apiUrl,
      primary: true,
    },
  ]
}

function cloneDeliveries(
  deliveries: Record<string, SpoolTargetDelivery>
): Record<string, SpoolTargetDelivery> {
  const out: Record<string, SpoolTargetDelivery> = {}
  for (const [k, v] of Object.entries(deliveries)) {
    out[k] = { ...v }
  }
  return out
}

function hasActivePendingDelivery(
  deliveries: Record<string, SpoolTargetDelivery>,
  configuredNames: ReadonlySet<string>
): boolean {
  for (const [name, state] of Object.entries(deliveries)) {
    if (state.status === 'pending' && configuredNames.has(name)) {
      return true
    }
  }
  return false
}

export { isPendingForUpstream }
