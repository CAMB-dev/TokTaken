<script setup lang="ts">
import type { OverviewRealtimeMinutePoint } from '@toktaken/shared'
import type { RealtimeMetric } from '~/lib/overview-charts'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { useAnimatedRealtimeBars } from '~/composables/shared/useAnimatedRealtimeBars'
import {
  buildRealtimeBarsGeometry,
  buildRealtimeTooltipRows,
  OVERVIEW_PLOT_HEIGHT,
  REALTIME_PLOT_PAD as PAD,
} from '~/lib/overview-charts'
import { formatLocalTimeHHmm } from '~/lib/telemetry-format'

const props = withDefaults(
  defineProps<{
    points: OverviewRealtimeMinutePoint[]
    metric: RealtimeMetric
    height?: number
  }>(),
  { height: OVERVIEW_PLOT_HEIGHT }
)

const clipId = `realtime-bars-clip-${useId()}`
const rootRef = useTemplateRef<HTMLElement>('root')
const { width } = useElementSize(rootRef)
const activeIndex = ref<number | null>(null)

const chart = computed(() =>
  buildRealtimeBarsGeometry({
    points: props.points,
    metric: props.metric,
    width: width.value,
    height: props.height,
  })
)

const animationSource = computed(() => ({
  chart: chart.value,
  metric: props.metric,
  width: width.value,
}))

const animatedBars = useAnimatedRealtimeBars(animationSource)

const activeBar = computed(() => {
  if (activeIndex.value === null) return undefined
  const target = chart.value.bars[activeIndex.value]
  if (!target) return undefined
  return animatedBars.value.find((bar) => !bar.exiting && bar.bucketStart === target.bucketStart)
})

const tooltipHeading = computed(() =>
  activeBar.value ? formatLocalTimeHHmm(activeBar.value.bucketStart) : ''
)

const tooltipRows = computed(() =>
  activeBar.value ? buildRealtimeTooltipRows(activeBar.value.point, props.metric) : []
)

watch(() => [props.points.length, props.metric] as const, () => { activeIndex.value = null })

function barOpacity(index: number | null, baseOpacity: number): number {
  if (index === null || activeIndex.value === null || activeIndex.value === index) {
    return baseOpacity
  }
  return baseOpacity * 0.4
}

function handlePointerMove(event: PointerEvent) {
  if (!props.points.length) return
  const left = rootRef.value?.getBoundingClientRect().left ?? 0
  const relX = event.clientX - left - chart.value.barsLeft
  const index = Math.floor(relX / Math.max(chart.value.stepX, 1))
  activeIndex.value = index >= 0 && index < props.points.length ? index : null
}

function step(delta: number) {
  if (!props.points.length) return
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
    aria-label="近 30 分钟实时上报柱状图，用左右方向键查看各分钟数据"
    @pointermove="handlePointerMove"
    @pointerleave="activeIndex = null"
    @blur="activeIndex = null"
    @keydown.left.prevent="step(-1)"
    @keydown.right.prevent="step(1)"
    @keydown.esc="activeIndex = null"
  >
    <svg v-if="width > 0" :width="width" :height="height" class="block overflow-visible" aria-hidden="true">
      <defs>
        <clipPath :id="clipId">
          <rect :x="chart.barsLeft" y="0" :width="chart.barsWidth" :height="chart.baseline + 2" />
        </clipPath>
      </defs>

      <g v-for="tick in chart.yTicks" :key="tick.y">
        <line
          :x1="PAD.left" :x2="width - PAD.right" :y1="tick.y" :y2="tick.y"
          :stroke="tick.y === chart.baseline ? 'var(--chart-axis-color)' : 'var(--chart-grid-color)'"
        />
        <text :x="PAD.left - 8" :y="tick.y + 4" text-anchor="end" class="ds-num fill-muted-foreground text-xs">
          {{ tick.label }}
        </text>
      </g>

      <text
        v-for="tick in chart.xTicks" :key="`${tick.x}-${tick.label}`"
        :x="tick.x" :y="height - 6" :text-anchor="tick.anchor"
        class="ds-num fill-muted-foreground text-xs"
      >
        {{ tick.label }}
      </text>

      <g :clip-path="`url(#${clipId})`">
        <g v-for="bar in animatedBars" :key="bar.bucketStart">
          <rect
            v-if="bar.height > 0.25 || bar.targetHeight > 0.25"
            :x="bar.x" :y="bar.y" :width="chart.barWidth" :height="bar.height" rx="1.5"
            fill="var(--ds-series-1)"
            :opacity="barOpacity(bar.index, bar.opacity)"
            class="transition-opacity duration-150 ease-out"
          />
          <rect
            v-else
            :x="bar.x" :y="chart.baseline - 2" :width="chart.barWidth" height="2" rx="1"
            :fill="activeIndex === bar.index ? 'var(--md-sys-color-outline)' : 'var(--chart-grid-color)'"
            :opacity="bar.opacity"
          />
        </g>
      </g>
    </svg>

    <OverviewChartTooltip
      v-if="activeBar"
      :heading="tooltipHeading"
      :rows="tooltipRows"
      :anchor-x="activeBar.cx"
      :anchor-y="activeBar.height > 0 ? activeBar.y : chart.baseline - 40"
      :container-width="width"
      :container-height="height"
    />
  </div>
</template>
