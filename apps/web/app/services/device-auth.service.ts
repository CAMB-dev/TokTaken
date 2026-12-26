import type {
  ApiSuccessResponse,
  ApproveDeviceAuthSessionRequest,
  ApproveDeviceAuthSessionResponse,
  DenyDeviceAuthSessionResponse,
  DeviceAuthSessionPreviewResponse,
} from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

/**
 * Pure HTTP transport adapter for CLI device OAuth2-like authorization endpoints.
 * UI components MUST NOT call services directly; consume via query/mutation composables.
 */
export const deviceAuthService = {
  async fetchSessionPreview(token: string): Promise<DeviceAuthSessionPreviewResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<DeviceAuthSessionPreviewResponse>>(
      `/api/v1/device-auth/sessions/${encodeURIComponent(token)}`
    )
    return response.data
  },

  async approveSession(
    token: string,
    payload: ApproveDeviceAuthSessionRequest
  ): Promise<ApproveDeviceAuthSessionResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<ApproveDeviceAuthSessionResponse>>(
      `/api/v1/device-auth/sessions/${encodeURIComponent(token)}/approve`,
      {
        method: 'POST',
        body: payload,
      }
    )
    return response.data
  },

  async denySession(token: string): Promise<DenyDeviceAuthSessionResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<DenyDeviceAuthSessionResponse>>(
      `/api/v1/device-auth/sessions/${encodeURIComponent(token)}/deny`,
      {
        method: 'POST',
      }
    )
    return response.data
  },
}
