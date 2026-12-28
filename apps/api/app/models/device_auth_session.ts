import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { DeviceAuthSessionSchema } from '#database/schema'
import Device from '#models/device'
import User from '#models/user'

export default class DeviceAuthSession extends DeviceAuthSessionSchema {
  static selfAssignPrimaryKey = true

  @column({ serializeAs: null })
  declare pollTokenHash: string | null

  @column({ serializeAs: null })
  declare authorizationCodeHash: string | null

  @column({ serializeAs: null })
  declare encryptedDeviceKey: string | null

  @belongsTo(() => User, {
    foreignKey: 'approvedByUserId',
  })
  declare approver: BelongsTo<typeof User>

  @belongsTo(() => Device, {
    foreignKey: 'deviceId',
  })
  declare device: BelongsTo<typeof Device>
}
