import vine from '@vinejs/vine'

const cacheWriteTierSchema = vine.object({
  ttlSeconds: vine.number().min(1).withoutDecimals(),
  tokens: vine.number().min(0).withoutDecimals(),
})

const requestTokenUsageSchema = vine.object({
  inputTokens: vine.number().min(0).withoutDecimals(),
  outputTokens: vine.number().min(0).withoutDecimals(),
  cacheReadTokens: vine.number().min(0).withoutDecimals().optional(),
  cacheWriteTokens: vine.number().min(0).withoutDecimals().optional(),
  cacheWriteTiers: vine.array(cacheWriteTierSchema).maxLength(16).optional(),
  reasoningTokens: vine.number().min(0).withoutDecimals().optional(),
})

const telemetryRequestSchema = vine.object({
  requestId: vine.string().trim().minLength(1).maxLength(128).optional(),
  sequence: vine.number().min(0).withoutDecimals().optional(),
  model: vine.string().trim().minLength(1).maxLength(128),
  provider: vine.string().trim().minLength(1).maxLength(64).optional(),
  type: vine.enum(['main', 'subagent', 'compact', 'other'] as const),
  subagentRole: vine.string().trim().maxLength(64).optional(),
  reasoningEffort: vine.string().trim().maxLength(32).optional(),
  status: vine.enum(['ok', 'error', 'rate_limited', 'timeout', 'cancelled'] as const).optional(),
  errorCode: vine.string().trim().maxLength(64).optional(),
  httpStatus: vine.number().min(100).max(599).withoutDecimals().optional(),
  stopReason: vine
    .enum(['end_turn', 'tool_use', 'max_tokens', 'stop_sequence', 'error', 'other'] as const)
    .optional(),
  streaming: vine.boolean().optional(),
  startedAt: vine.string().trim().maxLength(64).optional(),
  ttftMs: vine.number().min(0).withoutDecimals().nullable().optional(),
  durationMs: vine.number().min(0).withoutDecimals(),
  usage: requestTokenUsageSchema,
  tags: vine.record(vine.string().maxLength(256)).optional(),
})

export const ingestTurnValidator = vine.create({
  sessionId: vine.string().trim().minLength(1).maxLength(128),
  turnId: vine.string().trim().minLength(1).maxLength(128),
  parentTurnId: vine.string().trim().minLength(1).maxLength(128).optional(),
  harness: vine.string().trim().minLength(1).maxLength(64),
  harnessVersion: vine.string().trim().maxLength(64).optional(),
  projectKey: vine.string().trim().maxLength(128).optional(),
  status: vine.enum(['completed', 'error', 'cancelled', 'max_steps'] as const).optional(),
  startedAt: vine.string().trim().maxLength(64).optional(),
  endedAt: vine.string().trim().minLength(1).maxLength(64),
  durationMs: vine.number().min(0).withoutDecimals(),
  requests: vine.array(telemetryRequestSchema).minLength(1).maxLength(500),
  tags: vine.record(vine.string().maxLength(256)).optional(),
})
