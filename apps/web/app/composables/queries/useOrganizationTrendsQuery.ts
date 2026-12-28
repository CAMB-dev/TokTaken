import type {
  OrganizationTrendsQueryParams,
  OrganizationTrendsResponse,
} from '@toktaken/shared'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function useOrganizationTrendsQuery(organizationId: MaybeRefOrGetter<number>) {
  const tzOffsetMinutes = getBrowserTzOffsetMinutes()
  const resolvedOrgId = computed(() => toValue(organizationId))
  const queryParams = computed<OrganizationTrendsQueryParams>(() => ({
    tzOffsetMinutes,
  }))

  const query = useQuery<OrganizationTrendsResponse>({
    queryKey: computed(() =>
      queryKeys.analytics.organizationTrends(resolvedOrgId.value, queryParams.value)
    ),
    queryFn: () =>
      analyticsService.fetchOrganizationTrends(resolvedOrgId.value, queryParams.value),
    enabled: computed(() => resolvedOrgId.value > 0),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  })

  const errorMessage = computed(() => {
    const err = query.error.value as { data?: { error?: { message?: string } } } | null
    return err?.data?.error?.message ?? '无法加载组织趋势数据，请稍后重试。'
  })

  return {
    ...query,
    trends: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
    errorMessage,
  }
}
