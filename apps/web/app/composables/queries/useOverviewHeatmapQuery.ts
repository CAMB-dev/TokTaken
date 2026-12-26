import type { OverviewHeatmapQueryParams } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function useOverviewHeatmapQuery(options: {
  scope: MaybeRefOrGetter<'personal' | 'organization'>
  organizationId?: MaybeRefOrGetter<number | undefined>
}) {
  const scope = computed(() => toValue(options.scope))
  const orgId = computed(() => toValue(options.organizationId) ?? 0)
  const params = computed<OverviewHeatmapQueryParams>(() => ({
    tzOffsetMinutes: getBrowserTzOffsetMinutes(),
  }))

  const query = useQuery({
    queryKey: computed(() =>
      scope.value === 'organization'
        ? queryKeys.analytics.organizationHeatmap(orgId.value, params.value)
        : queryKeys.analytics.personalHeatmap(params.value)
    ),
    queryFn: () =>
      scope.value === 'organization'
        ? analyticsService.fetchOrganizationHeatmap(orgId.value, params.value)
        : analyticsService.fetchPersonalHeatmap(params.value),
    enabled: computed(() => scope.value === 'personal' || orgId.value > 0),
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
  })

  return {
    ...query,
    heatmap: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
  }
}
