import vine from '@vinejs/vine'

const tokenUsageSchema = vine.object({
  inputTokens: vine.number().min(0).withoutDecimals(),
  outputTokens: vine.number().min(0).withoutDecimals(),
  cacheReadTokens: vine.number().min(0).withoutDecimals(),
  cacheWriteTokens: vine.number().min(0).withoutDecimals(),
  reasoningTokens: vine.number().min(0).withoutDecimals(),
  totalTokens: vine.number().min(0).withoutDecimals(),
})

const costMetricsSchema = vine.object({
  inputCostUsd: vine.number().min(0),
  outputCostUsd: vine.number().min(0),
  cacheReadCostUsd: vine.number().min(0),
  cacheWriteCostUsd: vine.number().min(0),
  totalCostUsd: vine.number().min(0),
})

const telemetryEventSchema = vine.object({
  eventId: vine.string().trim().minLength(1).maxLength(128),
  occurredAt: vine.string().trim().minLength(1).maxLength(64),
  scopeType: vine.enum(['personal', 'organization'] as const).optional(),
  scopeId: vine.string().trim().minLength(1).maxLength(128).optional(),
  deviceId: vine.string().trim().minLength(1).maxLength(128).optional(),
  projectKey: vine.string().trim().minLength(1).maxLength(128),
  harnessId: vine.string().trim().minLength(1).maxLength(128),
  harnessVersion: vine.string().trim().maxLength(64).optional(),
  sessionId: vine.string().trim().maxLength(128).optional(),
  traceId: vine.string().trim().maxLength(128).optional(),
  turnId: vine.string().trim().maxLength(128).optional(),
  requestId: vine.string().trim().maxLength(128).optional(),
  granularity: vine.enum(['request', 'turn'] as const),
  provider: vine.string().trim().minLength(1).maxLength(64),
  model: vine.string().trim().minLength(1).maxLength(128),
  status: vine.enum(['ok', 'error', 'cancelled', 'timeout'] as const),
  latencyMs: vine.number().min(0).optional(),
  ttftMs: vine.number().min(0).optional(),
  usage: tokenUsageSchema,
  cost: costMetricsSchema.optional(),
  tags: vine.record(vine.string().maxLength(256)).optional(),
})

export const telemetryIngestBatchValidator = vine.create({
  events: vine.array(telemetryEventSchema).minLength(1).maxLength(1000),
})
