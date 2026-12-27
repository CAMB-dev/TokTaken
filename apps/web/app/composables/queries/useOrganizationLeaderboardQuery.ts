import type {
  OrganizationLeaderboardQueryParams,
  OrganizationLeaderboardRange,
  OrganizationLeaderboardResponse,
  OrganizationLeaderboardSortBy,
} from '@toktaken/shared'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function useOrganizationLeaderboardQuery(
  organizationId: MaybeRefOrGetter<number>,
  range: MaybeRefOrGetter<OrganizationLeaderboardRange>,
  sortBy: MaybeRefOrGetter<OrganizationLeaderboardSortBy>
) {
  const tzOffsetMinutes = getBrowserTzOffsetMinutes()
  const resolvedOrgId = computed(() => toValue(organizationId))
  const queryParams = computed<OrganizationLeaderboardQueryParams>(() => ({
    range: toValue(range),
    sortBy: toValue(sortBy),
    tzOffsetMinutes,
    limit: 100,
  }))

  const query = useQuery<OrganizationLeaderboardResponse>({
    queryKey: computed(() =>
      queryKeys.analytics.organizationLeaderboard(resolvedOrgId.value, queryParams.value)
    ),
    queryFn: () =>
      analyticsService.fetchOrganizationLeaderboard(resolvedOrgId.value, queryParams.value),
    enabled: computed(() => resolvedOrgId.value > 0),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  })

  const errorMessage = computed(() => {
    const err = query.error.value as { data?: { error?: { message?: string } } } | null
    return err?.data?.error?.message ?? '无法加载组织排行榜数据，请稍后重试。'
  })

  return {
    ...query,
    leaderboard: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
    errorMessage,
  }
}
