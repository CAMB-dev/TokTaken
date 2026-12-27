import type {
  PublicLeaderboardQueryParams,
  PublicLeaderboardRange,
  PublicLeaderboardResponse,
  PublicLeaderboardSortBy,
} from '@toktaken/shared'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { publicProfileService } from '~/services/public-profile.service'

export function usePublicLeaderboardQuery(
  range: MaybeRefOrGetter<PublicLeaderboardRange>,
  sortBy: MaybeRefOrGetter<PublicLeaderboardSortBy>
) {
  const tzOffsetMinutes = getBrowserTzOffsetMinutes()
  const queryParams = computed<PublicLeaderboardQueryParams>(() => ({
    range: toValue(range),
    sortBy: toValue(sortBy),
    tzOffsetMinutes,
    limit: 50,
  }))

  const query = useQuery<PublicLeaderboardResponse>({
    queryKey: computed(() => queryKeys.publicLeaderboard.list(queryParams.value)),
    queryFn: () => publicProfileService.getPublicLeaderboard(queryParams.value),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  })

  const errorMessage = computed(() => {
    const err = query.error.value as { data?: { error?: { message?: string } } } | null
    return err?.data?.error?.message ?? '无法加载公开排行榜数据，请稍后重试。'
  })

  return {
    ...query,
    leaderboard: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
    errorMessage,
  }
}
