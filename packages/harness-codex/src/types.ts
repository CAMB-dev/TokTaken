export const CODEX_HARNESS_ID = 'codex'
export const CODEX_CLI_HARNESS_ID = 'codex-cli'
export const CODEX_APP_HARNESS_ID = 'codex-app'
export const CODEX_HARNESS_ALIASES = [CODEX_CLI_HARNESS_ID, CODEX_APP_HARNESS_ID] as const

export const CODEX_HOOK_EVENTS = [
  'Stop',
  'SubagentStop',
  'SessionEnd',
  'PostToolUse',
] as const
export type CodexHookEvent = (typeof CODEX_HOOK_EVENTS)[number]

/** Filename of the TokTaken-managed runner script inside `<codexHome>/hooks/`. */
export const CODEX_RUNNER_FILENAME = 'toktaken-codex-hook.sh'
export const CODEX_WINDOWS_RUNNER_FILENAME = 'toktaken-codex-hook.mjs'

/** Stdin payload passed by Codex hooks (Stop / SubagentStop / SessionEnd). */
export interface CodexHookStdin {
  session_id?: string
  transcript_path?: string | null
  cwd?: string
  hook_event_name?: string
  model?: string
  turn_id?: string
  permission_mode?: string
  stop_hook_active?: boolean
  last_assistant_message?: string | null
  agent_id?: string
  agent_type?: string
  agent_transcript_path?: string | null
  reason?: string
}

export interface CodexTokenUsage {
  input_tokens?: number | null
  cached_input_tokens?: number | null
  cache_write_input_tokens?: number | null
  output_tokens?: number | null
  reasoning_output_tokens?: number | null
  total_tokens?: number | null
}

export interface CodexSessionMetaPayload {
  id?: string
  session_id?: string
  timestamp?: string
  cwd?: string
  workspace_roots?: string[]
  runtime_workspace_roots?: string[]
  originator?: string
  cli_version?: string
  source?: string | Record<string, unknown>
  model_provider?: string
  model?: string
}

export interface CodexTurnContextPayload {
  turn_id?: string
  root_turn_id?: string
  cwd?: string
  workspace_roots?: string[]
  model?: string
  effort?: string
  collaboration_mode?: {
    mode?: string
    settings?: {
      model?: string
      reasoning_effort?: string
    }
  }
}

export interface CodexTokenUsageRecordPayload {
  thread_id?: string
  turn_id?: string
  session_id?: string
  root_turn_id?: string
  response_id?: string
  model?: string
  effort?: string
  usage?: CodexTokenUsage | null
  turn_token_usage?: CodexTokenUsage | null
  thread_token_usage?: CodexTokenUsage | null
}

export interface CodexEventMsgPayload {
  type?: string
  turn_id?: string
  root_turn_id?: string
  started_at?: number
  completed_at?: number
  duration_ms?: number
  time_to_first_token_ms?: number
  reason?: string
  info?: {
    total_token_usage?: CodexTokenUsage | null
    last_token_usage?: CodexTokenUsage | null
    model_context_window?: number
  } | null
}

export interface CodexRolloutEntry {
  timestamp?: string
  ordinal?: number
  type?: string
  payload?: Record<string, unknown>
}
