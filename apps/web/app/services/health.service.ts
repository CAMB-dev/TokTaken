import type { ApiSuccessResponse, HealthStatusResponse } from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

/**
 * Pure HTTP transport adapter for backend health endpoints.
 * UI components MUST NOT call services directly; consume via `app/composables/queries/`.
 */
export const healthService = {
  async fetchStatus(): Promise<HealthStatusResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<HealthStatusResponse>>('/api/v1/health')
    return response.data
  },
}
