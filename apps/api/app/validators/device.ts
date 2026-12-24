import vine from '@vinejs/vine'

const deviceKinds = ['desktop', 'mac', 'server', 'vm', 'other'] as const
const deviceStatuses = ['active', 'revoked'] as const

export const listDevicesQueryValidator = vine.create({
  organizationId: vine.number().positive().withoutDecimals().optional(),
  status: vine.enum(deviceStatuses).optional(),
})

export const createDeviceValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  kind: vine.enum(deviceKinds),
  os: vine.string().trim().maxLength(64).nullable().optional(),
  hostname: vine.string().trim().maxLength(255).nullable().optional(),
  description: vine.string().trim().maxLength(500).nullable().optional(),
  organizationId: vine.number().positive().withoutDecimals().nullable().optional(),
})

export const updateDeviceValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120).optional(),
  kind: vine.enum(deviceKinds).optional(),
  os: vine.string().trim().maxLength(64).nullable().optional(),
  hostname: vine.string().trim().maxLength(255).nullable().optional(),
  description: vine.string().trim().maxLength(500).nullable().optional(),
})

export const deviceIdParamValidator = vine.create({
  id: vine.string().trim().uuid(),
})
