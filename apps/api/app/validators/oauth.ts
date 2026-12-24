import vine from '@vinejs/vine'

const providerParam = vine.string().trim().minLength(1).maxLength(32)

export const oauthRedirectValidator = vine.create({
  provider: providerParam,
  next: vine.string().trim().maxLength(1024).optional(),
})

export const oauthCallbackValidator = vine.create({
  provider: providerParam,
  code: vine.string().trim().maxLength(2048).optional(),
  state: vine.string().trim().maxLength(512).optional(),
  error: vine.string().trim().maxLength(256).optional(),
  errorDescription: vine.string().trim().maxLength(1024).optional(),
  error_description: vine.string().trim().maxLength(1024).optional(),
})
