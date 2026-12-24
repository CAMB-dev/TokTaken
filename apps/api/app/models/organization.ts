import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { OrganizationSchema } from '#database/schema'
import OrganizationMember from '#models/organization_member'
import User from '#models/user'

export default class Organization extends OrganizationSchema {
  @hasMany(() => OrganizationMember)
  declare members: HasMany<typeof OrganizationMember>

  @belongsTo(() => User, {
    foreignKey: 'createdByUserId',
  })
  declare creator: BelongsTo<typeof User>
}
