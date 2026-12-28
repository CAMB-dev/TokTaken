import {
  createReporterLogger,
  DiskSpoolStore,
  FileCursorStore,
  loadReporterConfig,
  TelemetryReporter,
  type FlushProgress,
  type FlushSummary,
  type HarnessAdapter,
  type ReporterPaths,
  type SessionCursor,
  type UpstreamFlushSummary,
} from '@toktaken/harness-core'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import { SyncProgressRenderer } from './progress.js'
import { CLI_VERSION, createCliUi, type CliUi } from './ui.js'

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
  /** Set true when already rendered inside an outer card (e.g. Hub or Setup Wizard). */
  embedded?: boolean
  /** Enable live in-place TTY progress bar updates (`\r\x1b[2K`). */
  liveProgress?: boolean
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
  const embedded = Boolean(options.embedded)
  const syncAdapters = options.adapters.filter(isSyncCapableAdapter)
  const progress = new SyncProgressRenderer({
    writeOut,
    ui,
    live: Boolean(options.liveProgress),
  })

  if (!embedded) {
    const title = options.dryRun
      ? `TokTaken CLI v${CLI_VERSION} · Historical Sync (Dry Run)`
      : `TokTaken CLI v${CLI_VERSION} · Historical Sync`
    writeOut(`\n${ui.banner(title)}\n${ui.railLine()}\n`)
  }

  const config = await loadReporterConfig({ paths, env })
  const logger = createReporterLogger({ logFile: paths.logFile, debug: config.debug })
  const cursorStore = new FileCursorStore(paths.cursorDir)

  const allTurns: TelemetryTurnIngestInput[] = []
  const cursorUpdatesByHarness: Array<{ harnessId: string; updates: SessionCursor[] }> = []
  const adapterStats: AdapterSyncStats[] = []

  try {
    for (const [adapterIdx, adapter] of syncAdapters.entries()) {
      const scanLabel =
        syncAdapters.length > 1
          ? `[${adapterIdx + 1}/${syncAdapters.length}] 扫描 ${adapter.id}`
          : `扫描 ${adapter.id}`

      const collected = await adapter.collectTurns!(
        {
          ...(options.since ? { since: options.since } : {}),
          ...(options.sessionId ? { sessionId: options.sessionId } : {}),
          ...(options.dataDir ? { dataDir: options.dataDir } : {}),
          includeReported: Boolean(options.includeReported),
          onProgress: (step) => {
            if (step.total > 0) {
              progress.update({
                label: scanLabel,
                completed: step.completed,
                total: step.total,
                labelWidth: 16,
              })
            }
          },
        },
        { cursorStore, logger }
      )
      progress.clear()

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
        writeOut(`${ui.railLine()}\n`)
        progress.finish({
          label: '扫描进度',
          completed: syncAdapters.length,
          total: syncAdapters.length,
          labelWidth: 10,
        })
        writeOut(
          `${ui.statusLine(
            'info',
            `Dry-run total across ${syncAdapters.length} harnesses: ${totalSessions} session(s), ${totalTurns} turn(s), ${totalRequests} request(s).`
          )}\n`
        )
      }
      if (!embedded) {
        writeOut(`${ui.railLine()}\n${ui.footer()}\n`)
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
      if (!embedded) {
        writeOut(
          `${ui.railLine()}\n${ui.statusLine('info', '扫描完成，没有需要上报的新增会话记录。')}\n${ui.railLine()}\n${ui.footer()}\n`
        )
      }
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

    writeOut(`${ui.railLine()}\n`)
    await reporter.enqueueTurns(allTurns, {
      ...(targetUpstreams ? { targetUpstreams } : {}),
      onProgress: (step) => {
        if (step.total > 0) {
          progress.update({
            label: '写入队列',
            completed: step.completed,
            total: step.total,
            labelWidth: 10,
          })
        }
      },
    })
    progress.clear()

    // Only advance shared harness cursors when syncing all enabled upstreams, so
    // selective `--upstream staging` backfills don't skip turns for sibling upstreams.
    if (!targetUpstreams && !config.disabled) {
      for (const item of cursorUpdatesByHarness) {
        await cursorStore.setSessions(item.harnessId, item.updates)
      }
    }

    const summary = await flushTargetUpstreams(reporter, targetUpstreams, progress)
    writeOut(formatFlushSummary('Flush result', summary, ui))

    const exitCode =
      summary.deferred > 0 && summary.sent === 0 && summary.duplicates === 0 ? 1 : 0

    if (!embedded) {
      writeOut(`${ui.railLine()}\n${ui.footer()}\n`)
    }

    return {
      adapterStats,
      totalSessions,
      totalTurns,
      totalRequests,
      flushSummary: summary,
      exitCode,
    }
  } finally {
    progress.clear()
  }
}

async function flushTargetUpstreams(
  reporter: TelemetryReporter,
  targetUpstreams: readonly string[] | undefined,
  progress: SyncProgressRenderer
): Promise<FlushSummary> {
  const runSingleFlush = async (
    label: string,
    upstreamName?: string
  ): Promise<FlushSummary> => {
    let lastProgress: FlushProgress | null = null
    const result = await reporter.flush({
      ...(upstreamName ? { upstream: upstreamName } : {}),
      onProgress: (step) => {
        lastProgress = step
        progress.update({
          label,
          completed: step.completed,
          total: step.total,
          labelWidth: 10,
        })
      },
    })
    if (lastProgress) {
      const snap = lastProgress as FlushProgress
      const remainingCount = upstreamName
        ? (result.upstreams?.find((item) => item.name === upstreamName)?.remaining ??
          result.remaining)
        : result.remaining
      const finalizedCompleted = Math.max(0, snap.total - remainingCount)
      progress.finish({
        label,
        completed: finalizedCompleted,
        total: snap.total,
        labelWidth: 10,
        incomplete: remainingCount > 0,
      })
    } else {
      progress.clear()
    }
    return result
  }

  if (!targetUpstreams || targetUpstreams.length === 0) {
    return runSingleFlush('上传进度')
  }
  if (targetUpstreams.length === 1) {
    return runSingleFlush(`上传 ${targetUpstreams[0]!}`, targetUpstreams[0]!)
  }

  let sent = 0
  let duplicates = 0
  let deferred = 0
  let dropped = 0
  let remaining = 0
  const upstreams: UpstreamFlushSummary[] = []

  for (const upstreamName of targetUpstreams) {
    const partial = await runSingleFlush(`上传 ${upstreamName}`, upstreamName)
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

