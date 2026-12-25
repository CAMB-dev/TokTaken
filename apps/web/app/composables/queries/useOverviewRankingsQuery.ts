import type { OverviewRankingsQueryParams, OverviewTrendRange } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function useOverviewRankingsQuery(options: {
  scope: MaybeRefOrGetter<'personal' | 'organization'>
  organizationId?: MaybeRefOrGetter<number | undefined>
  range: MaybeRefOrGetter<OverviewTrendRange>
}) {
  const scope = computed(() => toValue(options.scope))
  const orgId = computed(() => toValue(options.organizationId) ?? 0)
  const params = computed<OverviewRankingsQueryParams>(() => ({
    range: toValue(options.range),
    tzOffsetMinutes: getBrowserTzOffsetMinutes(),
  }))

  const query = useQuery({
    queryKey: computed(() =>
      scope.value === 'organization'
        ? queryKeys.analytics.organizationRankings(orgId.value, params.value)
        : queryKeys.analytics.personalRankings(params.value)
    ),
    queryFn: () =>
      scope.value === 'organization'
        ? analyticsService.fetchOrganizationRankings(orgId.value, params.value)
        : analyticsService.fetchPersonalRankings(params.value),
    enabled: computed(() => scope.value === 'personal' || orgId.value > 0),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  })

  return {
    ...query,
    rankings: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
  }
}
