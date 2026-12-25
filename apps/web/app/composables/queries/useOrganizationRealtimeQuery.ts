import type { MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { analyticsService } from '~/services/analytics.service'

export function useOrganizationRealtimeQuery(
  organizationIdSource: MaybeRefOrGetter<number | null | undefined>
) {
  const organizationId = computed(() => {
    const value = toValue(organizationIdSource)
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null
  })

  const query = useQuery({
    queryKey: computed(() => queryKeys.analytics.organizationRealtime(organizationId.value ?? 0)),
    queryFn: () => analyticsService.fetchOrganizationRealtime(organizationId.value as number),
    enabled: computed(() => organizationId.value !== null),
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
