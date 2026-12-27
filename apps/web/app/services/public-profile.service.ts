import type {
  ApiSuccessResponse,
  PublicLeaderboardQueryParams,
  PublicLeaderboardResponse,
  PublicProfileQueryParams,
  PublicProfileResponse,
} from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

/**
 * Pure HTTP transport adapter for public profile, own share preview, and leaderboard endpoints.
 * UI components MUST NOT call services directly; consume via query composables.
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

  async fetchOwnSharePreview(
    params: PublicProfileQueryParams = {}
  ): Promise<PublicProfileResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<PublicProfileResponse>>(
      '/api/v1/account/profile/share-preview',
      {
        query: {
          range: params.range,
          tzOffsetMinutes: params.tzOffsetMinutes,
        },
      }
    )
    return response.data
  },

  async getPublicLeaderboard(
    params: PublicLeaderboardQueryParams = {}
  ): Promise<PublicLeaderboardResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<PublicLeaderboardResponse>>(
      '/api/v1/public/leaderboard',
      {
        query: {
          range: params.range,
          sortBy: params.sortBy,
          tzOffsetMinutes: params.tzOffsetMinutes,
          limit: params.limit,
        },
      }
    )
    return response.data
  },
}
