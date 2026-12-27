<script setup lang="ts">
import type {
  OverviewTrendPoint,
  PublicProfileRange,
  PublicProfileTrendPoint,
} from '@toktaken/shared'
import { computed, ref } from 'vue'
import { formatCompactTokens, formatExactNumber } from '~/lib/telemetry-format'

type PublicTrendMetric = 'tokens' | 'turns'

const props = defineProps<{
  points: PublicProfileTrendPoint[]
  range: PublicProfileRange
  generatedAt: string
  rangeLabel: string
  isFetching?: boolean
}>()

const activeMetric = ref<PublicTrendMetric>('tokens')

const plotPoints = computed<OverviewTrendPoint[]>(() =>
  props.points.map((pt) => ({
    bucketStart: pt.bucketStart,
    label: pt.label,
    totalTokens: pt.totalTokens,
    inputTokens: 0,
    normalOutputTokens: 0,
    reasoningTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    estimatedCostUsd: 0,
    turnCount: pt.turnCount,
    requestCount: pt.requestCount,
  }))
)

const totalMetricValue = computed(() => {
  if (activeMetric.value === 'turns') {
    const sum = props.points.reduce((acc, pt) => acc + pt.turnCount, 0)
    return `${formatExactNumber(sum)} 轮`
  }
  const sum = props.points.reduce((acc, pt) => acc + pt.totalTokens, 0)
  return `${formatCompactTokens(sum)} Token`
})
</script>

<template>
  <section class="rounded-[20px] bg-card p-5 sm:p-6" aria-label="周期用量趋势">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <GoogleIcon name="show_chart" :size="20" class="text-muted-foreground" />
        <h2 class="ds-title-m text-foreground">{{ rangeLabel }}用量趋势</h2>
        <span class="ds-micro ds-num text-muted-foreground">{{ totalMetricValue }}</span>
      </div>

      <div
        class="inline-flex items-center rounded-full bg-(--md-sys-color-surface-container) p-0.5"
        role="group"
        aria-label="趋势指标切换"
      >
        <button
          type="button"
          :aria-pressed="activeMetric === 'tokens'"
          :class="[
            'rounded-full px-3 py-1 text-[12px] transition-colors',
            activeMetric === 'tokens'
              ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="activeMetric = 'tokens'"
        >
          Token
        </button>
        <button
          type="button"
          :aria-pressed="activeMetric === 'turns'"
          :class="[
            'rounded-full px-3 py-1 text-[12px] transition-colors',
            activeMetric === 'turns'
              ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="activeMetric = 'turns'"
        >
          轮次
        </button>
      </div>
    </div>

    <OverviewLinePlot
      :points="plotPoints"
      :previous-points="[]"
      bucket="1d"
      :range="range"
      :generated-at="generatedAt"
      :metric="activeMetric"
      :height="248"
      :class="isFetching ? 'opacity-70 transition-opacity duration-150' : 'transition-opacity duration-150'"
    />
  </section>
</template>
