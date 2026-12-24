import type { PersonalAnalyticsQueryParams } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { analyticsService } from '~/services/analytics.service'

function normalizeParams(raw: PersonalAnalyticsQueryParams): PersonalAnalyticsQueryParams {
  const normalized: PersonalAnalyticsQueryParams = {
    range: raw.range ?? '7d',
  }
  if (raw.bucket) normalized.bucket = raw.bucket
  if (raw.deviceId) normalized.deviceId = raw.deviceId
  if (raw.harness) normalized.harness = raw.harness
  if (raw.model) normalized.model = raw.model
  if (raw.requestType) normalized.requestType = raw.requestType
  return normalized
}

export function usePersonalAnalyticsQuery(
  paramsSource: MaybeRefOrGetter<PersonalAnalyticsQueryParams>
) {
  const normalizedParams = computed(() => normalizeParams(toValue(paramsSource)))

  const query = useQuery({
    queryKey: computed(() => queryKeys.analytics.personal(normalizedParams.value)),
    queryFn: () => analyticsService.fetchPersonalAnalytics(normalizedParams.value),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
  })

  return {
    ...query,
    dashboard: computed(() => query.data.value ?? null),
  }
}
