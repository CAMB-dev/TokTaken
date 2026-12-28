import {
  createReporterLogger,
  DiskSpoolStore,
  FileCursorStore,
  loadReporterConfig,
  TelemetryReporter,
  type FlushSummary,
  type HarnessAdapter,
  type ReporterPaths,
  type SessionCursor,
  type UpstreamFlushSummary,
} from '@toktaken/harness-core'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import { createCliUi, type CliUi } from './ui.js'

export interface RunHistoricalSyncOptions {
  adapters: readonly HarnessAdapter[]
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  writeOut: (chunk: string) => void
  ui?: CliUi
  fetchImpl?: typeof fetch
  since?: Date
  sessionId?: string
  dataDir?: string
  targetUpstreams?: readonly string[]
  includeReported?: boolean
  dryRun?: boolean
}

export interface AdapterSyncStats {
  harness: string
  displayName: string
  scannedSessions: number
  turnsFound: number
  requestsFound: number
}

export interface HistoricalSyncResult {
  adapterStats: AdapterSyncStats[]
  totalSessions: number
  totalTurns: number
  totalRequests: number
  flushSummary?: FlushSummary
  exitCode: number
}

export function isSyncCapableAdapter(adapter: HarnessAdapter): boolean {
  return typeof adapter.collectTurns === 'function'
}

export function parseSinceOption(raw: string): Date | undefined {
  const rel = /^(\d+)([mhd])$/i.exec(raw.trim())
  if (rel?.[1] && rel[2]) {
    const amount = Number(rel[1])
    const unit = rel[2].toLowerCase()
    const mult = unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000
    return new Date(Date.now() - amount * mult)
  }
  const ms = Date.parse(raw)
  return Number.isNaN(ms) ? undefined : new Date(ms)
}

export function formatFlushSummary(
  prefix: string,
  summary: FlushSummary,
  ui: CliUi = createCliUi({ useColor: false })
): string {
  const tone =
    summary.deferred > 0 && summary.sent === 0 && summary.duplicates === 0 ? 'warn' : 'success'
  const headline = `${prefix}: sent=${summary.sent}, duplicates=${summary.duplicates}, deferred=${summary.deferred}, dropped=${summary.dropped}, remaining=${summary.remaining}`
  const lines = [ui.statusLine(tone, headline)]
  if (summary.upstreams && summary.upstreams.length > 1) {
    for (const u of summary.upstreams) {
      lines.push(
        ui.railLine(
          `    ${u.name.padEnd(14)} sent=${u.sent}, duplicates=${u.duplicates}, deferred=${u.deferred}, dropped=${u.dropped}, remaining=${u.remaining} ${ui.dim(`(${u.apiUrl})`)}`,
          18
        )
      )
    }
  }
  return `${lines.join('\n')}\n`
}

/**
 * Scans local transcripts/databases across one or multiple Harnesses and flushes
 * discovered historical turns to configured TokTaken upstreams.
 */
export async function runHistoricalSync(
  options: RunHistoricalSyncOptions
): Promise<HistoricalSyncResult> {
  const { paths, env, writeOut } = options
  const ui = options.ui ?? createCliUi({ useColor: false })
  const syncAdapters = options.adapters.filter(isSyncCapableAdapter)

  const config = await loadReporterConfig({ paths, env })
  const logger = createReporterLogger({ logFile: paths.logFile, debug: config.debug })
  const cursorStore = new FileCursorStore(paths.cursorDir)

  const allTurns: TelemetryTurnIngestInput[] = []
  const cursorUpdatesByHarness: Array<{ harnessId: string; updates: SessionCursor[] }> = []
  const adapterStats: AdapterSyncStats[] = []

  for (const adapter of syncAdapters) {
    const collected = await adapter.collectTurns!(
      {
        ...(options.since ? { since: options.since } : {}),
        ...(options.sessionId ? { sessionId: options.sessionId } : {}),
        ...(options.dataDir ? { dataDir: options.dataDir } : {}),
        includeReported: Boolean(options.includeReported),
      },
      { cursorStore, logger }
    )

    const requestsFound = collected.turns.reduce((sum, turn) => sum + turn.requests.length, 0)
    adapterStats.push({
      harness: adapter.id,
      displayName: adapter.displayName,
      scannedSessions: collected.scannedSessions,
      turnsFound: collected.turns.length,
      requestsFound,
    })

    writeOut(
      `${ui.statusLine(
        collected.turns.length > 0 ? 'info' : 'muted',
        `[${adapter.id}] Scanned ${collected.scannedSessions} session(s): found ${collected.turns.length} turn(s), ${requestsFound} request(s).`
      )}\n`
    )

    if (options.dryRun && collected.turns.length > 0) {
      for (const turn of collected.turns.slice(0, 10)) {
        const tokens = turn.requests.reduce(
          (sum, req) =>
            sum +
            req.usage.inputTokens +
            (req.usage.cacheReadTokens ?? 0) +
            (req.usage.cacheWriteTokens ?? 0) +
            req.usage.outputTokens,
          0
        )
        writeOut(
          `${ui.railLine(`    • ${turn.turnId}  ${turn.endedAt}  project=${turn.projectKey ?? '-'}  reqs=${turn.requests.length}  tokens=${tokens}`, 6)}\n`
        )
      }
      if (collected.turns.length > 10) {
        writeOut(`${ui.railLine(`    ... and ${collected.turns.length - 10} more turn(s)`, 6)}\n`)
      }
    }

    allTurns.push(...collected.turns)
    if (collected.cursorUpdates.length > 0) {
      cursorUpdatesByHarness.push({
        harnessId: adapter.id,
        updates: collected.cursorUpdates,
      })
    }
  }

  const totalSessions = adapterStats.reduce((sum, item) => sum + item.scannedSessions, 0)
  const totalTurns = allTurns.length
  const totalRequests = adapterStats.reduce((sum, item) => sum + item.requestsFound, 0)

  if (options.dryRun) {
    if (syncAdapters.length > 1) {
      writeOut(
        `${ui.statusLine(
          'info',
          `Dry-run total across ${syncAdapters.length} harnesses: ${totalSessions} session(s), ${totalTurns} turn(s), ${totalRequests} request(s).`
        )}\n`
      )
    }
    return {
      adapterStats,
      totalSessions,
      totalTurns,
      totalRequests,
      exitCode: 0,
    }
  }

  if (allTurns.length === 0) {
    return {
      adapterStats,
      totalSessions,
      totalTurns: 0,
      totalRequests: 0,
      exitCode: 0,
    }
  }

  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })
  const reporter = new TelemetryReporter({
    config,
    spool,
    logger,
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
  })

  const targetUpstreams =
    options.targetUpstreams && options.targetUpstreams.length > 0
      ? options.targetUpstreams
      : undefined

  await reporter.enqueueTurns(allTurns, targetUpstreams ? { targetUpstreams } : {})

  // Only advance shared harness cursors when syncing all enabled upstreams, so
  // selective `--upstream staging` backfills don't skip turns for sibling upstreams.
  if (!targetUpstreams && !config.disabled) {
    for (const item of cursorUpdatesByHarness) {
      await cursorStore.setSessions(item.harnessId, item.updates)
    }
  }

  const summary = await flushTargetUpstreams(reporter, targetUpstreams)
  writeOut(formatFlushSummary('Flush result', summary, ui))

  const exitCode =
    summary.deferred > 0 && summary.sent === 0 && summary.duplicates === 0 ? 1 : 0

  return {
    adapterStats,
    totalSessions,
    totalTurns,
    totalRequests,
    flushSummary: summary,
    exitCode,
  }
}

async function flushTargetUpstreams(
  reporter: TelemetryReporter,
  targetUpstreams: readonly string[] | undefined
): Promise<FlushSummary> {
  if (!targetUpstreams || targetUpstreams.length === 0) {
    return reporter.flush()
  }
  if (targetUpstreams.length === 1) {
    return reporter.flush({ upstream: targetUpstreams[0]! })
  }

  let sent = 0
  let duplicates = 0
  let deferred = 0
  let dropped = 0
  let remaining = 0
  const upstreams: UpstreamFlushSummary[] = []

  for (const upstreamName of targetUpstreams) {
    const partial = await reporter.flush({ upstream: upstreamName })
    sent += partial.sent
    duplicates += partial.duplicates
    deferred += partial.deferred
    dropped += partial.dropped
    remaining = partial.remaining
    if (partial.upstreams) {
      upstreams.push(...partial.upstreams)
    }
  }

  return {
    sent,
    duplicates,
    deferred,
    dropped,
    remaining,
    upstreams,
  }
}
