import type {
  ApiSuccessResponse,
  OrganizationAnalyticsDashboardResponse,
  OrganizationAnalyticsQueryParams,
  PersonalAnalyticsDashboardResponse,
  PersonalAnalyticsQueryParams,
} from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

/**
 * Pure HTTP transport adapter for personal and organization token analytics endpoints.
 * UI components MUST NOT call services directly; consume via query composables.
 */
export const analyticsService = {
  async fetchPersonalAnalytics(
    params: PersonalAnalyticsQueryParams
  ): Promise<PersonalAnalyticsDashboardResponse> {
    const client = useApiClient()
    const query: Record<string, string> = {}

    if (params.range) query.range = params.range
    if (params.bucket) query.bucket = params.bucket
    if (params.deviceId) query.deviceId = params.deviceId
    if (params.harness) query.harness = params.harness
    if (params.model) query.model = params.model
    if (params.requestType) query.requestType = params.requestType

    const response = await client<ApiSuccessResponse<PersonalAnalyticsDashboardResponse>>(
      '/api/v1/analytics/personal',
      { query }
    )
    return response.data
  },

  async fetchOrganizationAnalytics(
    organizationId: number,
    params: OrganizationAnalyticsQueryParams
  ): Promise<OrganizationAnalyticsDashboardResponse> {
    const client = useApiClient()
    const query: Record<string, string> = {}

    if (params.range) query.range = params.range
    if (params.bucket) query.bucket = params.bucket
    if (params.harness) query.harness = params.harness
    if (params.model) query.model = params.model
    if (params.requestType) query.requestType = params.requestType

    const response = await client<ApiSuccessResponse<OrganizationAnalyticsDashboardResponse>>(
      `/api/v1/analytics/organizations/${organizationId}`,
      { query }
    )
    return response.data
  },
}
