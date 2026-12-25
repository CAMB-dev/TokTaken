import type { OrganizationAnalyticsQueryParams } from '@toktaken/shared'
import type { MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { useOrganizationAnalyticsQuery } from '~/composables/queries/useOrganizationAnalyticsQuery'

/** 组织聚合统计查询 + 页面需要的加载 / 失败 / 空数据状态，概览页与 Token 统计页共用。 */
export function useOrganizationAnalyticsDashboard(
  organizationId: MaybeRefOrGetter<number | null | undefined>,
  params: MaybeRefOrGetter<OrganizationAnalyticsQueryParams>
) {
  const { dashboard, isPending, isError, isFetching, isPlaceholderData, error, refetch } =
    useOrganizationAnalyticsQuery(organizationId, params)

  const hasFilters = computed(() => {
    const { harness, model, requestType } = toValue(params)
    return Boolean(harness || model || requestType)
  })

  const isEmpty = computed(() => {
    const summary = dashboard.value?.summary
    if (!summary || hasFilters.value) return false
    return summary.totalTokens === 0 && summary.requestCount === 0 && summary.turnCount === 0
  })

  const errorMessage = computed(() => {
    const err = error.value as { data?: { error?: { message?: string } } } | null
    return err?.data?.error?.message ?? '请检查网络后重试。'
  })

  return {
    dashboard,
    hasFilters,
    isEmpty,
    isFetching,
    isPlaceholderData,
    isInitialLoading: computed(() => isPending.value && !dashboard.value),
    isLoadFailed: computed(() => isError.value && !dashboard.value),
    isRefreshFailed: computed(() => isError.value && Boolean(dashboard.value)),
    errorMessage,
    refetch,
  }
}
