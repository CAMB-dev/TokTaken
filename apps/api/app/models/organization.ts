import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { OrganizationSchema } from '#database/schema'
import OrganizationInvitation from '#models/organization_invitation'
import OrganizationMember from '#models/organization_member'
import User from '#models/user'

export default class Organization extends OrganizationSchema {
  @hasMany(() => OrganizationMember)
  declare members: HasMany<typeof OrganizationMember>

  @hasMany(() => OrganizationInvitation)
  declare invitations: HasMany<typeof OrganizationInvitation>

  @belongsTo(() => User, {
    foreignKey: 'createdByUserId',
  })
  declare creator: BelongsTo<typeof User>
}
