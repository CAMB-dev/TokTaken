import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { OrganizationMemberSchema } from '#database/schema'
import Organization from '#models/organization'
import User from '#models/user'

export default class OrganizationMember extends OrganizationMemberSchema {
  @belongsTo(() => Organization)
  declare organization: BelongsTo<typeof Organization>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}
