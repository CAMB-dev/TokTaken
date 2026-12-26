export interface AntigravityProductSpec {
  /** Stable TokTaken harness ID (e.g. "antigravity-cli", future: "antigravity-app") */
  id: string
  /** Display name shown in CLI output */
  displayName: string
  /** Short description */
  description: string
  /** Subdirectory name under ~/.gemini (e.g. "antigravity-cli", "antigravity", "antigravity-ide") */
  appDataDirName: string
  /** Native Antigravity plugin directory name under ~/.gemini/config/plugins */
  pluginName: string
  /** Binary name for version detection when available */
  binaryName?: string
}

export const ANTIGRAVITY_CLI_SPEC: AntigravityProductSpec = {
  id: 'antigravity-cli',
  displayName: 'Antigravity CLI',
  description: 'Google Antigravity CLI (`agy`) lifecycle hook & transcript telemetry reporter',
  appDataDirName: 'antigravity-cli',
  pluginName: 'toktaken-reporter',
  binaryName: 'agy',
}

/**
 * Common camelCase stdin payload passed by Antigravity lifecycle hooks (`hooks.json`).
 */
export interface AntigravityHookStdin {
  conversationId?: string
  workspacePaths?: string[]
  transcriptPath?: string
  artifactDirectoryPath?: string
  modelName?: string
  lastUserInput?: string
  hookEventName?: string
  cwd?: string
  // Stop hook fields
  executionNum?: number
  terminationReason?: string
  error?: string
  fullyIdle?: boolean
  continuationActive?: boolean
  // Pre/PostInvocation fields
  invocationNum?: number
  initialNumSteps?: number
}

/**
 * Single JSONL entry from `<appDataDir>/brain/<conversationId>/.system_generated/logs/transcript.jsonl`.
 */
export interface AntigravityTranscriptStep {
  step_index: number
  source?: string
  type: string
  status?: string
  created_at?: string
  model?: string
  input_tokens?: number
  cache_read_tokens?: number
  cache_write_tokens?: number
  output_tokens?: number
  reasoning_tokens?: number
  thinking?: string
  content?: string
  error?: string
  exit_code?: number
  tool_calls?: Array<{ name?: string; args?: Record<string, unknown> }>
}

/**
 * Optional high-precision metadata extracted from read-only Antigravity conversation SQLite DB
 * (`conversations/<conversationId>.db`, protobuf-encoded `steps.metadata`).
 */
export interface AntigravityStepSqliteEnrichment {
  stepIndex: number
  startedAtIso?: string
  completedAtIso?: string
  ttftMs?: number
  durationMs?: number
  inputTokens?: number
  outputTokens?: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
  reasoningTokens?: number
  upstreamRequestId?: string
  turnUuid?: string
}

export interface AntigravityConversationMetadata {
  workspacePaths: string[]
  parentConversationId?: string
  agentName?: string
  source?: string
}
