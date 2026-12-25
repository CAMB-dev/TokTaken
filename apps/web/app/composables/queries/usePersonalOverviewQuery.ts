import type { OverviewQueryParams } from '@toktaken/shared'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function usePersonalOverviewQuery() {
  const params = computed<OverviewQueryParams>(() => ({
    tzOffsetMinutes: getBrowserTzOffsetMinutes(),
  }))

  const query = useQuery({
    queryKey: computed(() => queryKeys.analytics.personalOverview(params.value)),
    queryFn: () => analyticsService.fetchPersonalOverview(params.value),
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
    overview: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
    errorMessage,
  }
}
