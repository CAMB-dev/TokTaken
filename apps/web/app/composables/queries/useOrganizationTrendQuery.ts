import type { OverviewTrendQueryParams, OverviewTrendRange } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function useOrganizationTrendQuery(
  organizationId: MaybeRefOrGetter<number>,
  range: MaybeRefOrGetter<OverviewTrendRange>
) {
  const orgId = computed(() => toValue(organizationId))
  const params = computed<OverviewTrendQueryParams>(() => ({
    range: toValue(range),
    tzOffsetMinutes: getBrowserTzOffsetMinutes(),
  }))

  const query = useQuery({
    queryKey: computed(() => queryKeys.analytics.organizationTrend(orgId.value, params.value)),
    queryFn: () => analyticsService.fetchOrganizationTrend(orgId.value, params.value),
    enabled: computed(() => orgId.value > 0),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  })

  const errorMessage = computed(() => {
    const err = query.error.value as { data?: { error?: { message?: string } } } | null
    return err?.data?.error?.message ?? '请检查网络后重试。'
  })

  return {
    ...query,
    trend: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
    errorMessage,
  }
}
