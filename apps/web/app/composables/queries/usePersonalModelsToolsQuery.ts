import type { OverviewTrendRange, PersonalModelsToolsQueryParams } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { analyticsService } from '~/services/analytics.service'

export function usePersonalModelsToolsQuery(options: {
  range: MaybeRefOrGetter<OverviewTrendRange>
  harness?: MaybeRefOrGetter<string | undefined>
  model?: MaybeRefOrGetter<string | undefined>
}) {
  const params = computed<PersonalModelsToolsQueryParams>(() => {
    const harness = toValue(options.harness)?.trim() || undefined
    const model = toValue(options.model)?.trim() || undefined
    return {
      range: toValue(options.range),
      tzOffsetMinutes: getBrowserTzOffsetMinutes(),
      ...(harness ? { harness } : {}),
      ...(model ? { model } : {}),
    }
  })

  const query = useQuery({
    queryKey: computed(() => queryKeys.analytics.personalModelsTools(params.value)),
    queryFn: () => analyticsService.fetchPersonalModelsTools(params.value),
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
    data: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
    isRefreshFailed: computed(() => query.isError.value && Boolean(query.data.value)),
    errorMessage,
  }
}
