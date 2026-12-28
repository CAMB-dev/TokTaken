import vine from '@vinejs/vine'

export const cliVersionQueryValidator = vine.create({
  current: vine.string().trim().maxLength(64).optional(),
})
