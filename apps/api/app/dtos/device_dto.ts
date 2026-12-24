import type { AnalyticsScopeType, DeviceKind, DeviceStatus } from '@toktaken/shared'
import type { DateTime } from 'luxon'

export interface AuthenticatedDeviceContext {
  deviceId: string
  ownerUserId: number
  organizationId: number | null
  scopeType: AnalyticsScopeType
  scopeId: string
  name: string
  kind: DeviceKind
}

export interface CreateDeviceRecordDto {
  id: string
  ownerUserId: number
  organizationId: number | null
  name: string
  kind: DeviceKind
  os: string | null
  hostname: string | null
  description: string | null
  status: DeviceStatus
  keyPrefix: string
  keyHash: string
}

export interface UpdateDeviceRecordDto {
  name?: string
  kind?: DeviceKind
  os?: string | null
  hostname?: string | null
  description?: string | null
}

export interface RotateDeviceKeyRecordDto {
  keyPrefix: string
  keyHash: string
  keyRotatedAt: DateTime
}

export interface ListDevicesFilterDto {
  organizationId?: number | null
  status?: DeviceStatus
}
