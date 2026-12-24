import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { OrganizationInvitationSchema } from '#database/schema'
import Organization from '#models/organization'
import User from '#models/user'

export default class OrganizationInvitation extends OrganizationInvitationSchema {
  @belongsTo(() => Organization)
  declare organization: BelongsTo<typeof Organization>

  @belongsTo(() => User, {
    foreignKey: 'createdByUserId',
  })
  declare creator: BelongsTo<typeof User>
}
