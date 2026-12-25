import vine from '@vinejs/vine'

export const personalAnalyticsQueryValidator = vine.create({
  range: vine.enum(['24h', '7d', '30d'] as const).optional(),
  bucket: vine.enum(['1m', '5m', '15m', '1h', '6h', '1d'] as const).optional(),
  deviceId: vine.string().trim().uuid().optional(),
  harness: vine.string().trim().minLength(1).maxLength(64).optional(),
  model: vine.string().trim().minLength(1).maxLength(128).optional(),
  requestType: vine.enum(['main', 'subagent', 'compact', 'other'] as const).optional(),
})

export const organizationAnalyticsQueryValidator = vine.create({
  range: vine.enum(['24h', '7d', '30d'] as const).optional(),
  bucket: vine.enum(['1m', '5m', '15m', '1h', '6h', '1d'] as const).optional(),
  harness: vine.string().trim().minLength(1).maxLength(64).optional(),
  model: vine.string().trim().minLength(1).maxLength(128).optional(),
  requestType: vine.enum(['main', 'subagent', 'compact', 'other'] as const).optional(),
})
