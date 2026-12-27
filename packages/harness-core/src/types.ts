import type { TelemetryTurnIngestInput } from '@toktaken/shared'

export type HarnessId = string

export interface ReporterPaths {
  configDir: string
  configFile: string
  stateDir: string
  spoolDir: string
  deadLetterDir: string
  cursorDir: string
  logDir: string
  logFile: string
}

export interface StoredReporterConfig {
  apiUrl?: string
  deviceKey?: string
  disabled?: boolean
  debug?: boolean
  timeoutMs?: number
  harnessOptions?: Record<string, Record<string, unknown>>
}

export interface ResolvedReporterConfig {
  apiUrl: string
  deviceKey: string | null
  disabled: boolean
  debug: boolean
  timeoutMs: number
  harnessOptions: Record<string, Record<string, unknown>>
  sources: {
    apiUrl: 'env' | 'file' | 'default'
    deviceKey: 'env' | 'file' | 'none'
  }
}

export interface SessionCursor {
  sessionId: string
  lastStepIndex: number
  lastTurnId?: string
  lastTurnAnchorStep?: number
  updatedAt: string
}

export interface HarnessCursorState {
  version: 1
  sessions: Record<string, SessionCursor>
}

export interface SpoolEntry {
  id: string
  harness: HarnessId
  createdAt: string
  attempts: number
  lastAttemptAt?: string
  lastError?: string
  payload: TelemetryTurnIngestInput
}

export interface FlushSummary {
  sent: number
  duplicates: number
  deferred: number
  dropped: number
  remaining: number
}

export interface ReportTurnResult {
  status: 'sent' | 'duplicate' | 'spooled' | 'skipped'
  turnId: string
  error?: string
}

export interface HarnessHookContext {
  event: string
  rawStdin: string
  cliCommand: {
    nodePath: string
    cliEntryPath: string
  }
  config: ResolvedReporterConfig
  cursorStore: CursorStoreLike
  logger: ReporterLogger
  now: Date
}

export interface HarnessHookOutput {
  /** Normalized turns extracted during this hook invocation */
  turns: TelemetryTurnIngestInput[]
  /** Strict JSON object to print on stdout for the host harness */
  stdoutJson: Record<string, unknown>
  /** Cursor updates to persist once turns are accepted into spool/API */
  cursorUpdates?: SessionCursor[]
}

export interface HarnessSyncOptions {
  since?: Date
  sessionId?: string
  dataDir?: string
  includeReported?: boolean
}

export interface HarnessSyncOutput {
  turns: TelemetryTurnIngestInput[]
  scannedSessions: number
  cursorUpdates: SessionCursor[]
}

export interface HarnessInstallOptions {
  nodePath: string
  cliEntryPath: string
  targetDir?: string
  force?: boolean
}

export interface HarnessInstallResult {
  harness: HarnessId
  installed: boolean
  targetPath: string
  details: string[]
  warnings?: string[]
}

export interface HarnessUninstallResult {
  harness: HarnessId
  removed: boolean
  targetPath: string
  details: string[]
}

export interface HarnessStatusInfo {
  harness: HarnessId
  displayName: string
  detected: boolean
  installed: boolean
  version?: string
  installPath?: string
  dataPath?: string
  details: string[]
}

export interface HarnessAdapter {
  /** Stable identifier reported in TelemetryTurnIngestInput.harness (e.g. "antigravity-cli") */
  readonly id: HarnessId
  /** Optional CLI aliases that resolve to this adapter (e.g. "codex-cli", "codex-app" -> "codex") */
  readonly aliases?: readonly HarnessId[]
  /** Human-readable name (e.g. "Antigravity CLI") */
  readonly displayName: string
  /** Brief description shown in CLI help and status */
  readonly description: string
  /** Supported hook event names for `toktaken hook <id> <event>` */
  readonly supportedEvents: readonly string[]
  /** Fail-open JSON object printed on stdout if hook execution aborts before adapter returns */
  readonly defaultHookStdout?: Record<string, unknown>
  /** Inspect local machine detection and plugin installation state */
  getStatus(options?: { targetDir?: string; dataDir?: string }): Promise<HarnessStatusInfo>
  /** Install the harness-specific hook/plugin integration on this machine */
  install(options: HarnessInstallOptions): Promise<HarnessInstallResult>
  /** Remove the harness-specific hook/plugin integration from this machine */
  uninstall(options?: { targetDir?: string }): Promise<HarnessUninstallResult>
  /** Handle a live lifecycle hook invocation triggered by the harness */
  handleHook(ctx: HarnessHookContext): Promise<HarnessHookOutput>
  /** Optional offline/backfill scan of local harness transcripts/logs */
  collectTurns?(
    options: HarnessSyncOptions,
    deps: { cursorStore: CursorStoreLike; logger: ReporterLogger }
  ): Promise<HarnessSyncOutput>
}

export interface CursorStoreLike {
  getSession(harness: HarnessId, sessionId: string): Promise<SessionCursor | null>
  setSessions(harness: HarnessId, cursors: readonly SessionCursor[]): Promise<void>
}

export interface ReporterLogger {
  debug(message: string, meta?: Record<string, unknown>): void
  info(message: string, meta?: Record<string, unknown>): void
  warn(message: string, meta?: Record<string, unknown>): void
  error(message: string, meta?: Record<string, unknown>): void
}
