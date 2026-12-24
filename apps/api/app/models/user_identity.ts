import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { UserIdentitySchema } from '#database/schema'
import User from '#models/user'

export default class UserIdentity extends UserIdentitySchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}
