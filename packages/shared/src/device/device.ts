import type { AnalyticsScopeType } from '../scope/scope.js'

export type DeviceKind = 'desktop' | 'mac' | 'server' | 'vm' | 'other'

export type DeviceStatus = 'active' | 'revoked'

export interface DeviceSummary {
  id: string
  name: string
  kind: DeviceKind
  os: string | null
  hostname: string | null
  description: string | null
  status: DeviceStatus
  scopeType: AnalyticsScopeType
  organizationId: number | null
  keyPrefix: string
  keyRotatedAt: string | null
  lastSeenAt: string | null
  revokedAt: string | null
  createdAt: string
  updatedAt: string | null
}

export interface CreateDeviceRequest {
  name: string
  kind: DeviceKind
  os?: string | null
  hostname?: string | null
  description?: string | null
  organizationId?: number | null
}

export interface UpdateDeviceRequest {
  name?: string
  kind?: DeviceKind
  os?: string | null
  hostname?: string | null
  description?: string | null
}

export interface CreateDeviceResponse {
  device: DeviceSummary
  /** Plaintext secret key returned ONLY once upon creation */
  deviceKey: string
}

export interface RotateDeviceKeyResponse {
  device: DeviceSummary
  /** New plaintext secret key returned ONLY once upon rotation */
  deviceKey: string
}

export interface DeviceListResponse {
  devices: DeviceSummary[]
}
