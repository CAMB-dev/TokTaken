import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { analyticsService } from '~/services/analytics.service'

export function usePersonalRealtimeQuery() {
  const query = useQuery({
    queryKey: queryKeys.analytics.personalRealtime(),
    queryFn: () => analyticsService.fetchPersonalRealtime(),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
    refetchInterval: 15_000,
    retry: 1,
  })

  const errorMessage = computed(() => {
    const err = query.error.value as { data?: { error?: { message?: string } } } | null
    return err?.data?.error?.message ?? '请检查网络后重试。'
  })

  return {
    ...query,
    realtime: computed(() => query.data.value ?? null),
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
    errorMessage,
  }
}
