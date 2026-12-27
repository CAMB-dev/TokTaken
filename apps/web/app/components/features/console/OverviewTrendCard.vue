<script setup lang="ts">
import type { OverviewTrendRange, OverviewTrendResponse } from '@toktaken/shared'
import type { MetricTabItem } from '~/components/common/MetricTabsCard.vue'
import type { OverviewTrendMetric } from '~/lib/overview-charts'
import { computed, ref } from 'vue'
import {
  getTrendRangeMeta,
  OVERVIEW_PLOT_HEIGHT,
  OVERVIEW_TREND_RANGE_GROUPS,
} from '~/lib/overview-charts'
import {
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatUsd,
} from '~/lib/telemetry-format'

const props = withDefaults(
  defineProps<{
    trend: OverviewTrendResponse | null
    range: OverviewTrendRange
    isLoading: boolean
    isFetching: boolean
    isError: boolean
    analyticsTo?: string
  }>(),
  {
    analyticsTo: '/analytics',
  }
)

const emit = defineEmits<{
  'update:range': [range: OverviewTrendRange]
  retry: []
}>()

const activeTab = ref<OverviewTrendMetric>('tokens')
const rangeMeta = computed(() => getTrendRangeMeta(props.trend?.range ?? props.range))

const tabs = computed<MetricTabItem[]>(() => {
  const totals = props.trend?.totals
  const prev = props.trend?.previousTotals
  const cmp = props.trend?.comparison
  const prevLabel = rangeMeta.value.previousLabel

  return [
    {
      key: 'tokens',
      label: '总 Token',
      value: totals ? formatCompactTokens(totals.totalTokens) : '—',
      valueTitle: totals ? formatExactNumber(totals.totalTokens) : undefined,
      deltaRate: cmp ? cmp.totalTokensDeltaRate : undefined,
      deltaTitle: prev ? `${prevLabel}累计 ${formatCompactTokens(prev.totalTokens)}` : undefined,
    },
    {
      key: 'cost',
      label: '预估价值',
      value: totals ? formatUsd(totals.estimatedCostUsd) : '—',
      valueTitle: totals ? formatExactUsd(totals.estimatedCostUsd) : undefined,
      unit: totals ? 'USD' : undefined,
      deltaRate: cmp ? cmp.estimatedCostDeltaRate : undefined,
      deltaTitle: prev ? `${prevLabel}累计 ${formatUsd(prev.estimatedCostUsd)}` : undefined,
    },
    {
      key: 'turns',
      label: '总轮次',
      value: totals ? formatCompactTokens(totals.turnCount) : '—',
      valueTitle: totals
        ? `${formatExactNumber(totals.turnCount)} 轮 · ${formatExactNumber(totals.requestCount)} 次请求`
        : undefined,
      unit: totals ? '轮' : undefined,
      deltaRate: cmp ? cmp.turnCountDeltaRate : undefined,
      deltaTitle: prev ? `${prevLabel}累计 ${formatExactNumber(prev.turnCount)} 轮` : undefined,
    },
  ]
})
</script>

<template>
  <MetricTabsCard v-model="activeTab" :tabs="tabs" aria-label="周期用量指标">
    <div
      v-if="isLoading && !trend"
      class="ds-skeleton h-[325px] w-full"
      aria-busy="true"
      aria-label="正在加载周期趋势数据"
    />

    <div
      v-else-if="isError && !trend"
      class="flex h-[325px] flex-col items-center justify-center gap-2.5 text-center"
      role="alert"
    >
      <GoogleIcon name="cloud_off" :size="24" class="text-muted-foreground" />
      <p class="ds-caption">无法加载周期趋势数据</p>
      <button type="button" class="ds-btn ds-btn--tonal ds-btn--sm" @click="emit('retry')">
        重试
      </button>
    </div>

    <OverviewLinePlot
      v-else-if="trend"
      :points="trend.points"
      :previous-points="trend.previousPoints"
      :bucket="trend.bucket"
      :range="trend.range"
      :generated-at="trend.generatedAt"
      :metric="activeTab"
      :height="OVERVIEW_PLOT_HEIGHT"
      :class="isFetching ? 'opacity-75 transition-opacity duration-150' : 'transition-opacity duration-150'"
    />

    <template #footer>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
        <MenuSelect
          :model-value="range"
          label="统计周期"
          :groups="OVERVIEW_TREND_RANGE_GROUPS"
          align="start"
          trigger-variant="plain"
          @update:model-value="emit('update:range', $event)"
        />
        <div class="ds-legend" aria-label="图例">
          <span class="ds-legend__item">
            <span class="ds-legend__key bg-(--ds-series-1)" aria-hidden="true" />
            <span>本期</span>
          </span>
          <span class="ds-legend__item">
            <span
              class="inline-block h-0 w-3 border-t-2 border-dashed border-(--ds-series-1) opacity-45"
              aria-hidden="true"
            />
            <span>{{ rangeMeta.previousLabel }}</span>
          </span>
        </div>
      </div>
      <NuxtLink :to="analyticsTo" class="ds-btn ds-btn--text ds-btn--sm -mr-3">
        <span>查看 Token 统计</span>
        <GoogleIcon name="chevron_right" :size="18" />
      </NuxtLink>
    </template>
  </MetricTabsCard>
</template>
