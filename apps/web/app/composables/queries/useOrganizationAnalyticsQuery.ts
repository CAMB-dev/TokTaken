import type { OrganizationAnalyticsQueryParams } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { analyticsService } from '~/services/analytics.service'

function normalizeParams(raw: OrganizationAnalyticsQueryParams): OrganizationAnalyticsQueryParams {
  const normalized: OrganizationAnalyticsQueryParams = {
    range: raw.range ?? '7d',
  }
  if (raw.bucket) normalized.bucket = raw.bucket
  if (raw.harness) normalized.harness = raw.harness
  if (raw.model) normalized.model = raw.model
  if (raw.requestType) normalized.requestType = raw.requestType
  return normalized
}

export function useOrganizationAnalyticsQuery(
  organizationIdSource: MaybeRefOrGetter<number | null | undefined>,
  paramsSource: MaybeRefOrGetter<OrganizationAnalyticsQueryParams>
) {
  const organizationId = computed(() => {
    const value = toValue(organizationIdSource)
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null
  })
  const normalizedParams = computed(() => normalizeParams(toValue(paramsSource)))

  const query = useQuery({
    queryKey: computed(() =>
      queryKeys.analytics.organization(organizationId.value ?? 0, normalizedParams.value)
    ),
    queryFn: () =>
      analyticsService.fetchOrganizationAnalytics(
        organizationId.value as number,
        normalizedParams.value
      ),
    enabled: computed(() => organizationId.value !== null),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
  })

  return {
    ...query,
    dashboard: computed(() => query.data.value ?? null),
  }
}
