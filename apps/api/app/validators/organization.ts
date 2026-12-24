import vine from '@vinejs/vine'

const positiveInt = () => vine.number().positive().withoutDecimals()

export const organizationIdParamValidator = vine.create({
  id: positiveInt(),
})

export const organizationMemberParamsValidator = vine.create({
  id: positiveInt(),
  userId: positiveInt(),
})

export const invitationTokenParamValidator = vine.create({
  token: vine.string().trim().minLength(1).maxLength(128),
})

export const createOrganizationValidator = vine.create({
  name: vine.string().trim().minLength(2).maxLength(64),
  slug: vine
    .string()
    .trim()
    .toLowerCase()
    .minLength(2)
    .maxLength(48)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
})

export const updateOrganizationMemberRoleValidator = vine.create({
  role: vine.enum(['admin', 'member'] as const),
})

export const transferOrganizationOwnershipValidator = vine.create({
  targetUserId: positiveInt(),
})
