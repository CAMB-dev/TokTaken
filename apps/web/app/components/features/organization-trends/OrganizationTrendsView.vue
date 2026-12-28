<script setup lang="ts">
import { computed } from 'vue'
import { useOrganizationTrendsQuery } from '~/composables/queries/useOrganizationTrendsQuery'
import { formatUtcOffset } from '~/lib/telemetry-format'

const props = defineProps<{
  organizationId: number
  organizationName: string
}>()

const {
  trends,
  isInitialLoading,
  isFetching,
  isLoadFailed,
  errorMessage,
  refetch,
} = useOrganizationTrendsQuery(() => props.organizationId)

const isEmpty = computed(
  () =>
    Boolean(trends.value) &&
    trends.value!.summary.totalTokens === 0 &&
    trends.value!.summary.requestCount === 0
)
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="趋势"
      :description="`${organizationName} 近 52 周（364 天 · 每柱 7 日滚动汇总）技术栈演进、团队活跃与成本增效走势 · ${formatUtcOffset()}`"
    >
      <template #actions>
        <button
          type="button"
          class="ds-btn ds-btn--icon"
          aria-label="刷新组织趋势"
          title="刷新组织趋势"
          :disabled="isFetching"
          @click="refetch()"
        >
          <GoogleIcon
            name="refresh"
            :size="20"
            :class="isFetching ? 'animate-spin' : ''"
          />
        </button>
      </template>
    </PageHeader>

    <OrganizationTrendsSkeleton v-if="isInitialLoading" />

    <AnalyticsLoadError
      v-else-if="isLoadFailed"
      :message="errorMessage ?? '无法加载组织趋势数据'"
      @retry="refetch()"
    />

    <template v-else-if="trends">
      <OrganizationTrendsKpiGrid :summary="trends.summary" />

      <div v-if="isEmpty" class="ds-card">
        <EmptyState
          icon="show_chart"
          title="过去 52 周暂无组织用量记录"
          description="组织成员接入设备并上报模型调用后，这里将按 7 日滚动窗口展示年度技术栈演进、团队活跃与成本增效走势。"
        />
      </div>

      <template v-else>
        <OrganizationTrendsStackCard
          :models="trends.models"
          :harnesses="trends.harnesses"
          :reasoning-efforts="trends.reasoningEfforts"
          :is-fetching="isFetching"
        />

        <div class="grid items-stretch gap-5 @min-[1100px]/page:grid-cols-12">
          <OrganizationTrendsAdoptionCard
            class="@min-[1100px]/page:col-span-6"
            :summary="trends.summary"
            :points="trends.weeklyPoints"
            :is-fetching="isFetching"
          />

          <OrganizationTrendsEfficiencyCard
            class="@min-[1100px]/page:col-span-6"
            :summary="trends.summary"
            :points="trends.weeklyPoints"
            :is-fetching="isFetching"
          />
        </div>
      </template>
    </template>
  </div>
</template>
