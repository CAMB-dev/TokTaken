<script setup lang="ts">
import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import type { TrendMetric } from '~/lib/telemetry-chart'
import { computed, ref } from 'vue'

const props = defineProps<{
  points: TelemetryTimeSeriesPoint[]
  bucket: TimeBucketInterval
}>()

const metric = ref<TrendMetric>('tokens')
const metricOptions = [
  { value: 'tokens', label: 'Token' },
  { value: 'requests', label: '请求' },
  { value: 'latency', label: '延迟' },
] as const

const hasActivity = computed(() =>
  props.points.some((point) => point.totalTokens > 0 || (point.requestCount ?? point.eventCount) > 0)
)
</script>

<template>
  <SectionPanel title="用量趋势">
    <template #actions>
      <SegmentedTabs v-model="metric" label="趋势指标" :options="metricOptions" />
    </template>
    <template v-if="hasActivity">
      <TelemetryTrendChart :points="points" :bucket="bucket" :metric="metric" :height="320" />
      <TrendLegend :metric="metric" class="mt-3" />
    </template>
    <EmptyState v-else icon="bar_chart" title="没有符合筛选条件的数据" />
  </SectionPanel>
</template>
