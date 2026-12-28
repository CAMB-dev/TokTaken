import type { DeviceKind } from '@toktaken/shared'
import type { DateTime } from 'luxon'

export interface CreateDeviceAuthSessionRecordDto {
  id: string
  sessionToken: string
  pollTokenHash: string
  codeChallenge: string
  suggestedName: string | null
  suggestedKind: DeviceKind
  clientName: string | null
  expiresAt: DateTime
}

export interface ApproveDeviceAuthSessionRecordDto {
  approvedByUserId: number
  deviceId: string
  authorizationCodeHash: string
  encryptedDeviceKey: string
  approvedAt: DateTime
  codeExpiresAt: DateTime
}
