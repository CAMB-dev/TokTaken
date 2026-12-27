import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chmod, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type {
  CursorStoreLike,
  HarnessAdapter,
  HarnessHookContext,
  HarnessHookOutput,
  HarnessInstallOptions,
  HarnessInstallResult,
  HarnessStatusInfo,
  HarnessSyncOptions,
  HarnessSyncOutput,
  HarnessUninstallResult,
  ReporterLogger,
  SessionCursor,
} from '@toktaken/harness-core'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import {
  listInstalledTokTakenCodexEvents,
  mergeTokTakenCodexHooks,
  pruneTokTakenCodexHooks,
  readHooksConfigFile,
  writeHooksConfigFile,
} from './hooks-config.js'
import { extractTurnsFromRollout, parseRolloutFile } from './rollout-parser.js'
import {
  CODEX_HARNESS_ALIASES,
  CODEX_HARNESS_ID,
  CODEX_HOOK_EVENTS,
  CODEX_RUNNER_FILENAME,
  type CodexHookStdin,
} from './types.js'

const execFileAsync = promisify(execFile)
const HOOK_TIMEOUT_SECONDS = 15
/** During offline sync, a rollout file untouched for this long is treated as finalized. */
const IDLE_FINALIZE_MS = 10 * 60_000

export interface CodexAdapterOptions {
  homeDir?: string
  /** Codex home override (defaults to $CODEX_HOME or ~/.codex). */
  codexHome?: string
  /** Binary name used for version detection; null disables detection. */
  binaryName?: string | null
}

/**
 * Unified OpenAI Codex harness adapter covering Codex CLI (`codex-cli`) and
 * Codex Desktop App / VS Code / App Server (`codex-app`) via shared `~/.codex/hooks.json`.
 *
 * Each ingested turn is dynamically tagged as `codex-cli` or `codex-app` based on
 * `session_meta.payload.source` and `session_meta.payload.originator`, preventing
 * duplicate reporting across CLI and App surfaces.
 */
export class CodexHarnessAdapter implements HarnessAdapter {
  readonly id = CODEX_HARNESS_ID
  readonly aliases = CODEX_HARNESS_ALIASES
  readonly displayName = 'Codex (CLI & App)'
  readonly description = 'OpenAI Codex CLI, Desktop App & IDE (hooks.json Stop/SubagentStop/SessionEnd hooks)'
  readonly supportedEvents = CODEX_HOOK_EVENTS
  readonly defaultHookStdout: Record<string, unknown> = {}

  private readonly codexHome: string
  private readonly binaryName: string | null
  private cachedVersion: string | undefined

  constructor(options: CodexAdapterOptions = {}) {
    const envDir = options.homeDir ? undefined : process.env.CODEX_HOME?.trim()
    this.codexHome = path.resolve(
      options.codexHome ?? (envDir || path.join(options.homeDir ?? os.homedir(), '.codex'))
    )
    this.binaryName = options.binaryName === undefined ? 'codex' : options.binaryName
  }

  getCodexHome(targetDir?: string): string {
    return targetDir ? path.resolve(targetDir) : this.codexHome
  }

  getHooksConfigPath(targetDir?: string): string {
    return path.join(this.getCodexHome(targetDir), 'hooks.json')
  }

  getRunnerPath(targetDir?: string): string {
    return path.join(this.getCodexHome(targetDir), 'hooks', CODEX_RUNNER_FILENAME)
  }

  getDefaultSessionsDir(): string {
    return path.join(this.codexHome, 'sessions')
  }

  async getStatus(options?: { targetDir?: string; dataDir?: string }): Promise<HarnessStatusInfo> {
    const codexHome = this.getCodexHome(options?.targetDir)
    const hooksPath = this.getHooksConfigPath(options?.targetDir)
    const runnerPath = this.getRunnerPath(options?.targetDir)
    const dataPath = options?.dataDir ? path.resolve(options.dataDir) : this.getDefaultSessionsDir()
    const version = await this.detectBinaryVersion()
    const details: string[] = []
    if (version) details.push(`binary=codex v${version}`)
    details.push(`dataDir=${dataPath}${existsSync(dataPath) ? '' : ' (not found)'}`)

    let events: string[] = []
    try {
      const { config } = await readHooksConfigFile(hooksPath)
      events = listInstalledTokTakenCodexEvents(config)
    } catch (error) {
      details.push(`hooks.json unreadable: ${error instanceof Error ? error.message : String(error)}`)
    }
    const runnerExists = existsSync(runnerPath)
    const installed = events.length > 0 && runnerExists
    details.push(
      installed
        ? `hooks installed (${events.join(', ')})`
        : events.length > 0
          ? 'hooks registered but runner script missing (re-run install)'
          : 'hooks not installed'
    )

    return {
      harness: this.id,
      displayName: this.displayName,
      detected: Boolean(version) || existsSync(codexHome),
      installed,
      ...(version ? { version } : {}),
      installPath: hooksPath,
      dataPath,
      details,
    }
  }

  async install(options: HarnessInstallOptions): Promise<HarnessInstallResult> {
    const hooksPath = this.getHooksConfigPath(options.targetDir)
    const runnerPath = this.getRunnerPath(options.targetDir)

    // Read existing hooks.json first so invalid JSON aborts before writing anything.
    const { config } = await readHooksConfigFile(hooksPath)

    await mkdir(path.dirname(runnerPath), { recursive: true, mode: 0o755 })
    await writeFile(runnerPath, buildCodexRunnerScript(options.nodePath, options.cliEntryPath, this.id), {
      encoding: 'utf8',
      mode: 0o755,
    })
    await chmod(runnerPath, 0o755)

    const merged = mergeTokTakenCodexHooks(
      config,
      CODEX_HOOK_EVENTS.map((event) => ({
        event,
        command: `${shellQuote(runnerPath)} ${event}`,
        timeoutSeconds: HOOK_TIMEOUT_SECONDS,
      }))
    )
    if (merged.changed) {
      await writeHooksConfigFile(hooksPath, merged.config)
    }

    const details = [
      `Wrote fail-open hook runner: ${runnerPath}`,
      merged.changed
        ? `Registered ${CODEX_HOOK_EVENTS.join(', ')} hooks in ${hooksPath}`
        : `Hooks already up to date in ${hooksPath}`,
      'Automatically tags turns as codex-cli or codex-app from session metadata',
    ]

    return {
      harness: this.id,
      installed: true,
      targetPath: hooksPath,
      details,
    }
  }

  async uninstall(options?: { targetDir?: string }): Promise<HarnessUninstallResult> {
    const hooksPath = this.getHooksConfigPath(options?.targetDir)
    const runnerPath = this.getRunnerPath(options?.targetDir)
    const details: string[] = []

    const { config, existed } = await readHooksConfigFile(hooksPath)
    const pruned = existed ? pruneTokTakenCodexHooks(config) : { config, removed: 0 }
    if (pruned.removed > 0) {
      await writeHooksConfigFile(hooksPath, pruned.config)
      details.push(
        `Removed ${pruned.removed} TokTaken hook entr${pruned.removed === 1 ? 'y' : 'ies'} from ${hooksPath}`
      )
    } else {
      details.push(`No TokTaken hooks found in ${hooksPath}`)
    }

    const runnerExisted = existsSync(runnerPath)
    if (runnerExisted) {
      await rm(runnerPath, { force: true })
      details.push(`Removed hook runner: ${runnerPath}`)
    }

    return {
      harness: this.id,
      removed: pruned.removed > 0 || runnerExisted,
      targetPath: hooksPath,
      details,
    }
  }

  async handleHook(ctx: HarnessHookContext): Promise<HarnessHookOutput> {
    // Codex Stop/SubagentStop/SessionEnd hooks treat `{}` as no-op allow.
    const stdoutJson: Record<string, unknown> = {}
    try {
      const payload = parseHookStdin(ctx.rawStdin)
      if (!payload) {
        ctx.logger.debug('Codex hook invoked with empty or invalid stdin', { event: ctx.event })
        return { turns: [], stdoutJson }
      }

      const event = payload.hook_event_name?.trim() || ctx.event
      const isSubagentHook = event === 'SubagentStop'
      const rawTranscriptPath =
        (isSubagentHook ? payload.agent_transcript_path?.trim() : undefined) ||
        payload.transcript_path?.trim()
      const sessionId = payload.session_id?.trim()
      const transcriptPath =
        rawTranscriptPath && existsSync(rawTranscriptPath)
          ? rawTranscriptPath
          : sessionId
            ? await this.findRolloutBySessionId(sessionId)
            : undefined

      if (!transcriptPath || !existsSync(transcriptPath)) {
        ctx.logger.debug('Codex rollout transcript not found for hook invocation', {
          event,
          sessionId,
          rawTranscriptPath,
        })
        return { turns: [], stdoutJson }
      }

      const lines = await parseRolloutFile(transcriptPath)
      if (lines.length === 0) {
        return { turns: [], stdoutJson }
      }

      const fallbackSessionId =
        (isSubagentHook ? payload.agent_id?.trim() : undefined) ||
        sessionId ||
        inferSessionIdFromFilename(transcriptPath)
      const cursorKey = fallbackSessionId
      const [cursor, version] = await Promise.all([
        ctx.cursorStore.getSession(this.id, cursorKey),
        this.detectBinaryVersion(),
      ])

      const extracted = extractTurnsFromRollout(lines, {
        fallbackSessionId,
        ...(version ? { fallbackHarnessVersion: version } : {}),
        ...(payload.cwd?.trim() ? { fallbackCwd: payload.cwd.trim() } : {}),
        ...(payload.model?.trim() ? { fallbackModel: payload.model.trim() } : {}),
        ...(cursor ? { afterLineIndex: cursor.lastStepIndex } : {}),
        ...(isSubagentHook && payload.agent_type?.trim()
          ? { subagentRole: payload.agent_type.trim() }
          : {}),
        ...(isSubagentHook && sessionId && payload.turn_id?.trim()
          ? { parentTurnId: `${sessionId}:${payload.turn_id.trim()}` }
          : {}),
        finalizeLastTurn: true,
      })

      const cursorUpdates: SessionCursor[] = []
      if (extracted.highestReportedLineIndex !== null) {
        const lastTurn = extracted.turns[extracted.turns.length - 1]
        cursorUpdates.push({
          sessionId: extracted.meta.sessionId ?? cursorKey,
          lastStepIndex: extracted.highestReportedLineIndex,
          ...(lastTurn ? { lastTurnId: lastTurn.turnId } : {}),
          updatedAt: ctx.now.toISOString(),
        })
      }

      return {
        turns: extracted.turns,
        stdoutJson,
        ...(cursorUpdates.length > 0 ? { cursorUpdates } : {}),
      }
    } catch (error) {
      ctx.logger.warn('Codex hook processing failed (failed open)', {
        event: ctx.event,
        error: error instanceof Error ? error.message : String(error),
      })
      return { turns: [], stdoutJson }
    }
  }

  async collectTurns(
    options: HarnessSyncOptions,
    deps: { cursorStore: CursorStoreLike; logger: ReporterLogger }
  ): Promise<HarnessSyncOutput> {
    const roots = options.dataDir
      ? [path.resolve(options.dataDir)]
      : [
          this.getDefaultSessionsDir(),
          path.join(this.codexHome, 'archived_sessions'),
        ].filter((dir) => existsSync(dir))

    if (roots.length === 0) {
      return { turns: [], scannedSessions: 0, cursorUpdates: [] }
    }

    const now = new Date()
    const version = await this.detectBinaryVersion()
    const turns: TelemetryTurnIngestInput[] = []
    const cursorUpdates: SessionCursor[] = []
    const seenSessions = new Set<string>()
    let scannedSessions = 0

    for (const root of roots) {
      const files = await walkJsonlFiles(root)
      for (const filePath of files) {
        const inferredId = inferSessionIdFromFilename(filePath)
        if (options.sessionId && inferredId !== options.sessionId) continue

        const fileStat = await stat(filePath).catch(() => null)
        if (!fileStat) continue
        if (options.since && fileStat.mtime < options.since) continue

        const lines = await parseRolloutFile(filePath)
        if (lines.length === 0) continue

        const prelimSessionId =
          extractSessionIdQuick(lines) ?? inferredId
        if (options.sessionId && prelimSessionId !== options.sessionId) continue
        if (seenSessions.has(prelimSessionId)) continue
        seenSessions.add(prelimSessionId)
        scannedSessions += 1

        const cursor = options.includeReported
          ? null
          : await deps.cursorStore.getSession(this.id, prelimSessionId)

        const extracted = extractTurnsFromRollout(lines, {
          fallbackSessionId: prelimSessionId,
          ...(version ? { fallbackHarnessVersion: version } : {}),
          ...(cursor ? { afterLineIndex: cursor.lastStepIndex } : {}),
          finalizeLastTurn: now.getTime() - fileStat.mtimeMs > IDLE_FINALIZE_MS,
        })

        const filteredTurns = options.since
          ? extracted.turns.filter((turn) => Date.parse(turn.endedAt) >= options.since!.getTime())
          : extracted.turns
        if (filteredTurns.length > 0) {
          turns.push(...filteredTurns)
        }

        if (extracted.highestReportedLineIndex !== null) {
          const lastTurn = extracted.turns[extracted.turns.length - 1]
          cursorUpdates.push({
            sessionId: extracted.meta.sessionId ?? prelimSessionId,
            lastStepIndex: extracted.highestReportedLineIndex,
            ...(lastTurn ? { lastTurnId: lastTurn.turnId } : {}),
            updatedAt: now.toISOString(),
          })
        }
      }
    }

    deps.logger.debug('Collected Codex turns during sync', {
      harness: this.id,
      scannedSessions,
      turns: turns.length,
    })

    return {
      turns,
      scannedSessions,
      cursorUpdates,
    }
  }

  private async findRolloutBySessionId(sessionId: string): Promise<string | undefined> {
    const roots = [
      this.getDefaultSessionsDir(),
      path.join(this.codexHome, 'archived_sessions'),
    ].filter((dir) => existsSync(dir))
    for (const root of roots) {
      const files = await walkJsonlFiles(root)
      const matched = files.find((filePath) => path.basename(filePath).includes(sessionId))
      if (matched) return matched
    }
    return undefined
  }

  private async detectBinaryVersion(): Promise<string | undefined> {
    if (this.cachedVersion !== undefined) return this.cachedVersion || undefined
    if (!this.binaryName) {
      this.cachedVersion = ''
      return undefined
    }
    try {
      const { stdout } = await execFileAsync(this.binaryName, ['--version'], { timeout: 2_000 })
      const match = /\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/.exec(stdout.trim())
      this.cachedVersion = match?.[0] ?? stdout.trim().split(/\s+/).pop() ?? ''
    } catch {
      this.cachedVersion = ''
    }
    return this.cachedVersion || undefined
  }
}

export function createCodexAdapter(options: CodexAdapterOptions = {}): CodexHarnessAdapter {
  return new CodexHarnessAdapter(options)
}

function parseHookStdin(raw: string): CodexHookStdin | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = JSON.parse(trimmed) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as CodexHookStdin)
      : null
  } catch {
    return null
  }
}

async function walkJsonlFiles(rootDir: string): Promise<string[]> {
  const out: string[] = []
  const stack: string[] = [rootDir]
  while (stack.length > 0) {
    const dir = stack.pop()!
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        stack.push(fullPath)
      } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        out.push(fullPath)
      }
    }
  }
  return out
}

function inferSessionIdFromFilename(filePath: string): string {
  const base = path.basename(filePath, '.jsonl')
  const uuidMatch = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(base)
  return uuidMatch?.[1] ?? base
}

function extractSessionIdQuick(lines: readonly { entry: { type?: string; payload?: Record<string, unknown> } }[]): string | undefined {
  for (const { entry } of lines.slice(0, 5)) {
    if (entry.type === 'session_meta' && entry.payload) {
      const id = entry.payload.id ?? entry.payload.session_id
      if (typeof id === 'string' && id.trim()) return id.trim()
    }
  }
  return undefined
}

/**
 * Fail-open hook runner for Codex (`Stop`, `SubagentStop`, `SessionEnd`).
 * Always drains stdin, discards reporter output, prints `{}` and exits 0.
 */
export function buildCodexRunnerScript(
  nodePath: string,
  cliEntryPath: string,
  harnessId: string
): string {
  const quotedNode = shellQuote(nodePath)
  const quotedCli = shellQuote(cliEntryPath)
  const quotedHarness = shellQuote(harnessId)
  return `#!/usr/bin/env sh
# Managed by TokTaken harness reporter (${harnessId}). Do not edit; re-run \`toktaken install ${harnessId}\`.
EVENT="\${1:-Stop}"
PAYLOAD="$(cat 2>/dev/null || true)"
if [ -x ${quotedNode} ] && [ -f ${quotedCli} ]; then
  printf '%s' "$PAYLOAD" | ${quotedNode} ${quotedCli} hook ${quotedHarness} "$EVENT" >/dev/null 2>&1 || true
fi
printf '{}\\n'
exit 0
`
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`
}
