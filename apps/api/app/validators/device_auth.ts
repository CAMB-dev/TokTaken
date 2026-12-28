import vine from '@vinejs/vine'

const deviceKinds = ['desktop', 'mac', 'server', 'vm', 'other'] as const

export const createDeviceAuthSessionValidator = vine.create({
  suggestedName: vine.string().trim().maxLength(120).nullable().optional(),
  suggestedKind: vine.enum(deviceKinds).optional(),
  codeChallenge: vine
    .string()
    .trim()
    .minLength(43)
    .maxLength(128)
    .regex(/^[A-Za-z0-9_-]+$/),
  clientName: vine.string().trim().maxLength(120).nullable().optional(),
})

export const deviceAuthTokenParamValidator = vine.create({
  token: vine
    .string()
    .trim()
    .minLength(16)
    .maxLength(96)
    .regex(/^[A-Za-z0-9_-]+$/),
})

export const approveDeviceAuthSessionValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  kind: vine.enum(deviceKinds),
  description: vine.string().trim().maxLength(500).nullable().optional(),
})

export const pollDeviceAuthSessionValidator = vine.create({
  pollToken: vine.string().trim().minLength(20).maxLength(128),
  codeVerifier: vine
    .string()
    .trim()
    .minLength(32)
    .maxLength(128)
    .regex(/^[A-Za-z0-9._~-]+$/),
})

export const exchangeDeviceAuthCodeValidator = vine.create({
  sessionToken: vine
    .string()
    .trim()
    .minLength(16)
    .maxLength(96)
    .regex(/^[A-Za-z0-9_-]+$/),
  authorizationCode: vine.string().trim().minLength(16).maxLength(128),
  codeVerifier: vine
    .string()
    .trim()
    .minLength(32)
    .maxLength(128)
    .regex(/^[A-Za-z0-9._~-]+$/),
})
