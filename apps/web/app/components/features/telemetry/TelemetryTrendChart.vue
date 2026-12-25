<script setup lang="ts">
import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import type { TrendMetric } from '~/lib/telemetry-chart'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { buildTrendChart, TREND_PLOT_PAD as PAD } from '~/lib/telemetry-chart'

const props = defineProps<{
  points: TelemetryTimeSeriesPoint[]
  bucket: TimeBucketInterval
  metric: TrendMetric
  height: number
}>()

const rootRef = useTemplateRef<HTMLElement>('root')
const { width } = useElementSize(rootRef)
const activeIndex = ref<number | null>(null)

const chart = computed(() =>
  buildTrendChart({
    points: props.points,
    bucket: props.bucket,
    metric: props.metric,
    width: width.value,
    height: props.height,
  })
)
const activeColumn = computed(() =>
  activeIndex.value === null ? undefined : chart.value.columns[activeIndex.value]
)
const activePoint = computed(() =>
  activeIndex.value === null ? undefined : props.points[activeIndex.value]
)

watch(
  () => props.points,
  () => (activeIndex.value = null)
)

function handlePointer(event: PointerEvent) {
  const left = rootRef.value?.getBoundingClientRect().left ?? 0
  const index = Math.floor((event.clientX - left - PAD.left) / chart.value.slotWidth)
  activeIndex.value = index >= 0 && index < props.points.length ? index : null
}

function step(delta: number) {
  const last = props.points.length - 1
  const from = activeIndex.value ?? (delta > 0 ? -1 : last + 1)
  activeIndex.value = Math.max(0, Math.min(last, from + delta))
}
</script>

<template>
  <div
    ref="root"
    class="relative w-full min-w-0 rounded-[4px]"
    :style="{ height: `${height}px` }"
    tabindex="0"
    role="group"
    aria-label="趋势图，用左右方向键查看各时间段"
    @pointermove="handlePointer"
    @pointerleave="activeIndex = null"
    @blur="activeIndex = null"
    @keydown.left.prevent="step(-1)"
    @keydown.right.prevent="step(1)"
    @keydown.esc="activeIndex = null"
  >
    <svg v-if="width > 0" :width="width" :height="height" class="block overflow-visible" aria-hidden="true">
      <g v-for="tick in chart.yTicks" :key="tick.y">
        <line
          :x1="PAD.left" :x2="width - PAD.right" :y1="tick.y" :y2="tick.y"
          :stroke="tick.y === chart.baseline ? 'var(--chart-axis-color)' : 'var(--chart-grid-color)'"
        />
        <text :x="PAD.left - 10" :y="tick.y + 4" text-anchor="end" class="ds-num fill-muted-foreground text-xs">
          {{ tick.label }}
        </text>
      </g>
      <text
        v-for="tick in chart.xTicks" :key="tick.x" :x="tick.x" :y="height - 6" text-anchor="middle"
        class="ds-num fill-muted-foreground text-xs"
      >
        {{ tick.label }}
      </text>

      <g
        v-for="(column, index) in chart.columns" :key="index"
        :opacity="activeIndex === null || activeIndex === index ? 1 : 0.45"
      >
        <rect
          v-for="(segment, order) in column.segments" :key="order"
          :x="column.cx - chart.barWidth / 2" :y="segment.y"
          :width="chart.barWidth" :height="segment.height > 2 ? segment.height - 1 : segment.height"
          :fill="segment.color"
        />
      </g>

      <line
        v-if="activeColumn && metric === 'latency'"
        :x1="activeColumn.cx" :x2="activeColumn.cx" :y1="PAD.top" :y2="chart.baseline"
        stroke="var(--chart-crosshair-color)"
      />
      <g v-for="line in chart.lines" :key="line.color">
        <path :d="line.path" fill="none" :stroke="line.color" stroke-width="2" stroke-linecap="round" />
        <circle v-for="dot in line.dots" :key="dot[0]" :cx="dot[0]" :cy="dot[1]" r="3" :fill="line.color" />
      </g>
    </svg>

    <TrendTooltip
      v-if="activeColumn && activePoint"
      :point="activePoint"
      :bucket="bucket"
      :metric="metric"
      :x="activeColumn.cx"
      :container-width="width"
    />
  </div>
</template>
