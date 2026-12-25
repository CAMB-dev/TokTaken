<script setup lang="ts">
import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import type { TrendMetric } from '~/lib/telemetry-chart'
import { computed } from 'vue'
import { formatTrendValue, TREND_SERIES } from '~/lib/telemetry-chart'
import { formatBucketTick, formatExactNumber, formatShortDateTime } from '~/lib/telemetry-format'

const props = defineProps<{
  point: TelemetryTimeSeriesPoint
  bucket: TimeBucketInterval
  metric: TrendMetric
  x: number
  containerWidth: number
}>()

const heading = computed(() =>
  props.bucket === '1d'
    ? formatBucketTick(props.point.bucketStart, props.bucket)
    : formatShortDateTime(props.point.bucketStart)
)

const rows = computed(() =>
  TREND_SERIES[props.metric].map((item) => ({
    label: item.label,
    color: item.color,
    value: formatTrendValue(props.metric, item.read(props.point)),
  }))
)

/** 不属于图中序列的补充读数 */
const extras = computed(() => {
  if (props.metric === 'tokens') {
    return [
      { label: '合计', value: formatExactNumber(props.point.totalTokens) },
      ...(props.point.reasoningTokens > 0
        ? [{ label: '输出中的推理', value: formatExactNumber(props.point.reasoningTokens) }]
        : []),
    ]
  }
  return props.point.errorCount > 0
    ? [{ label: '失败请求', value: formatExactNumber(props.point.errorCount) }]
    : []
})

const position = computed(() =>
  props.x > props.containerWidth / 2
    ? { right: `${props.containerWidth - props.x + 20}px` }
    : { left: `${props.x + 20}px` }
)
</script>

<template>
  <div class="ds-tip ds-tip--rich absolute top-2 z-20" :style="position" aria-live="polite">
    <p class="ds-tip__head ds-num">{{ heading }}</p>
    <div class="grid grid-cols-[12px_max-content_max-content] items-center gap-x-2 leading-5">
      <template v-for="row in rows" :key="row.label">
        <span class="ds-tip__key" :style="{ background: row.color }" />
        <span class="ds-tip__val">{{ row.value }}</span>
        <span class="ds-tip__name">{{ row.label }}</span>
      </template>
      <template v-for="row in extras" :key="row.label">
        <span />
        <span class="ds-tip__val">{{ row.value }}</span>
        <span class="ds-tip__name">{{ row.label }}</span>
      </template>
    </div>
  </div>
</template>
