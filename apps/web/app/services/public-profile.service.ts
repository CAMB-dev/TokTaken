import type {
  ApiSuccessResponse,
  PublicProfileQueryParams,
  PublicProfileResponse,
} from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

/**
 * Pure HTTP transport adapter for unauthenticated public profile showcase endpoints.
 * UI components MUST NOT call services directly; consume via `usePublicProfileQuery`.
 */
export const publicProfileService = {
  async getPublicProfile(
    slug: string,
    params: PublicProfileQueryParams = {}
  ): Promise<PublicProfileResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<PublicProfileResponse>>(
      `/api/v1/public/profiles/${encodeURIComponent(slug)}`,
      {
        query: {
          range: params.range,
          tzOffsetMinutes: params.tzOffsetMinutes,
        },
      }
    )
    return response.data
  },
}
