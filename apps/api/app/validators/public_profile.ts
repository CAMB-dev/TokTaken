import { PUBLIC_PROFILE_RANGES } from '@toktaken/shared'
import vine from '@vinejs/vine'

export const updateProfileVisibilityValidator = vine.compile(
  vine.object({
    isPublic: vine.boolean(),
  })
)

export const publicProfileQueryValidator = vine.compile(
  vine.object({
    range: vine.enum(PUBLIC_PROFILE_RANGES).optional(),
    tzOffsetMinutes: vine.number().min(-840).max(840).optional(),
  })
)
