<script setup lang="ts">
import type {
  OrganizationTrendsSummary,
  OrganizationTrendsWeeklyPoint,
} from '@toktaken/shared'
import type { MetricTabItem } from '~/components/common/MetricTabsCard.vue'
import type { OrganizationTrendsEfficiencyTab } from '~/lib/organization-trends-charts'
import { computed, ref } from 'vue'
import { ORG_TRENDS_LINE_PLOT_HEIGHT } from '~/lib/organization-trends-charts'
import { formatExactUsd, formatPercent, formatUsd } from '~/lib/telemetry-format'

const props = defineProps<{
  summary: OrganizationTrendsSummary
  points: OrganizationTrendsWeeklyPoint[]
  isFetching?: boolean
}>()

const activeTab = ref<OrganizationTrendsEfficiencyTab>('costSavings')

const latest = computed<OrganizationTrendsWeeklyPoint | null>(
  () => props.points[props.points.length - 1] ?? null
)

const tabs = computed<MetricTabItem[]>(() => {
  const cur = latest.value
  const latestCost = cur?.estimatedCostUsd ?? 0
  const latestSavings = cur?.cacheSavingsUsd ?? 0
  const latestCacheHit =
    cur && cur.cacheHitRate !== null ? cur.cacheHitRate : props.summary.avgCacheHitRate
  const latestReasoning =
    cur && cur.reasoningShare !== null ? cur.reasoningShare : props.summary.avgReasoningShare

  return [
    {
      key: 'costSavings',
      label: '花费与节省',
      value: formatUsd(latestCost),
      unit: 'USD',
      valueTitle: `近 7 日花费 ${formatExactUsd(latestCost)} USD · 缓存节省 ${formatExactUsd(latestSavings)} USD`,
      subText: `近 7 日缓存省 ${formatUsd(latestSavings)}`,
    },
    {
      key: 'cacheHitRate',
      label: '缓存命中率',
      value: formatPercent(latestCacheHit),
      subText: `年度均值 ${formatPercent(props.summary.avgCacheHitRate)}`,
    },
    {
      key: 'reasoningShare',
      label: '思考 Token 占比',
      value: formatPercent(latestReasoning),
      subText: `年度均值 ${formatPercent(props.summary.avgReasoningShare)}`,
    },
  ]
})

const footerCaption = computed(() => {
  if (activeTab.value === 'cacheHitRate') {
    return '缓存读取 ÷（未命中输入 + 缓存读取），无输入调用周留白'
  }
  return '思考 Token ÷ 总输出 Token，无输出调用周留白'
})
</script>

<template>
  <MetricTabsCard v-model="activeTab" :tabs="tabs" aria-label="成本花费与缓存推理效率趋势">
    <OrganizationTrendsLinePlot
      :points="points"
      :mode="activeTab"
      :height="ORG_TRENDS_LINE_PLOT_HEIGHT"
      aria-label="成本与增效 52 周趋势图，用左右方向键查看各 7 日窗口"
      :class="isFetching ? 'opacity-75 transition-opacity duration-150' : 'transition-opacity duration-150'"
    />

    <template #footer>
      <div v-if="activeTab === 'costSavings'" class="ds-legend" aria-label="图例">
        <span class="ds-legend__item">
          <span class="ds-legend__key bg-(--ds-series-1)" aria-hidden="true" />
          <span>预估花费</span>
        </span>
        <span class="ds-legend__item">
          <span class="ds-legend__key bg-(--chart-4)" aria-hidden="true" />
          <span>缓存节省</span>
        </span>
      </div>
      <p v-else class="ds-micro text-muted-foreground">{{ footerCaption }}</p>
    </template>
  </MetricTabsCard>
</template>
