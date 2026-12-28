import type {
  ApiSuccessResponse,
  CliVersionInfoResponse,
  CreateDeviceRequest,
  CreateDeviceResponse,
  DeviceListResponse,
  DeviceStatus,
  DeviceSummary,
  RotateDeviceKeyResponse,
  UpdateDeviceRequest,
} from '@toktaken/shared'
import { CLI_VERSION_ENDPOINT_PATH } from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

export interface ListDevicesParams {
  organizationId?: number | null
  status?: DeviceStatus
}

/**
 * Pure HTTP transport adapter for device registration and key management endpoints.
 * UI components MUST NOT call services directly; consume via query/mutation composables.
 */
export const deviceService = {
  async listDevices(params: ListDevicesParams = {}): Promise<DeviceListResponse> {
    const client = useApiClient()
    const query: Record<string, string | number> = {}
    if (params.organizationId) {
      query.organizationId = params.organizationId
    }
    if (params.status) {
      query.status = params.status
    }

    const response = await client<ApiSuccessResponse<DeviceListResponse>>('/api/v1/devices', {
      query,
    })
    return response.data
  },

  async createDevice(payload: CreateDeviceRequest): Promise<CreateDeviceResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<CreateDeviceResponse>>('/api/v1/devices', {
      method: 'POST',
      body: payload,
    })
    return response.data
  },

  async updateDevice(id: string, payload: UpdateDeviceRequest): Promise<DeviceSummary> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<DeviceSummary>>(
      `/api/v1/devices/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: payload,
      }
    )
    return response.data
  },

  async rotateDeviceKey(id: string): Promise<RotateDeviceKeyResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<RotateDeviceKeyResponse>>(
      `/api/v1/devices/${encodeURIComponent(id)}/rotate-key`,
      {
        method: 'POST',
      }
    )
    return response.data
  },

  async revokeDevice(id: string): Promise<DeviceSummary> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<DeviceSummary>>(
      `/api/v1/devices/${encodeURIComponent(id)}/revoke`,
      {
        method: 'POST',
      }
    )
    return response.data
  },

  async deleteDevice(id: string): Promise<void> {
    const client = useApiClient()
    await client(`/api/v1/devices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async getCliVersion(): Promise<CliVersionInfoResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<CliVersionInfoResponse>>(
      CLI_VERSION_ENDPOINT_PATH
    )
    return response.data
  },
}
