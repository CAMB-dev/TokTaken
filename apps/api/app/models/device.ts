import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { DeviceSchema } from '#database/schema'
import Organization from '#models/organization'
import User from '#models/user'

export default class Device extends DeviceSchema {
  static selfAssignPrimaryKey = true

  @column({ serializeAs: null })
  declare keyHash: string

  @belongsTo(() => User, {
    foreignKey: 'ownerUserId',
  })
  declare owner: BelongsTo<typeof User>

  @belongsTo(() => Organization, {
    foreignKey: 'organizationId',
  })
  declare organization: BelongsTo<typeof Organization>
}
