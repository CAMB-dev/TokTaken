import {
  PUBLIC_LEADERBOARD_RANGES,
  PUBLIC_LEADERBOARD_SORT_BY,
  PUBLIC_PROFILE_RANGES,
} from '@toktaken/shared'
import vine from '@vinejs/vine'
import { PUBLIC_PROFILE_ID_PATTERN } from '#services/public_profile_id_codec'

export const updateProfileVisibilityValidator = vine.compile(
  vine.object({
    isPublic: vine.boolean(),
  })
)

export const publicProfileParamsValidator = vine.compile(
  vine.object({
    slug: vine.string().trim().toLowerCase().regex(PUBLIC_PROFILE_ID_PATTERN),
  })
)

export const publicProfileQueryValidator = vine.compile(
  vine.object({
    range: vine.enum(PUBLIC_PROFILE_RANGES).optional(),
    tzOffsetMinutes: vine.number().min(-840).max(840).optional(),
  })
)

export const publicLeaderboardQueryValidator = vine.compile(
  vine.object({
    range: vine.enum(PUBLIC_LEADERBOARD_RANGES).optional(),
    sortBy: vine.enum(PUBLIC_LEADERBOARD_SORT_BY).optional(),
    tzOffsetMinutes: vine.number().min(-840).max(840).optional(),
    limit: vine.number().min(1).max(100).optional(),
  })
)
