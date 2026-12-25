import type { OverviewQueryParams } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function useOrganizationOverviewQuery(
  organizationIdSource: MaybeRefOrGetter<number | null | undefined>
) {
  const organizationId = computed(() => {
    const value = toValue(organizationIdSource)
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null
  })

  const params = computed<OverviewQueryParams>(() => ({
    tzOffsetMinutes: getBrowserTzOffsetMinutes(),
  }))

  const query = useQuery({
    queryKey: computed(() =>
      queryKeys.analytics.organizationOverview(organizationId.value ?? 0, params.value)
    ),
    queryFn: () =>
      analyticsService.fetchOrganizationOverview(organizationId.value as number, params.value),
    enabled: computed(() => organizationId.value !== null),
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
