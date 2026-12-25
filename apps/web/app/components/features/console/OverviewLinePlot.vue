<script setup lang="ts">
import type { OverviewTrendPoint, OverviewTrendRange } from '@toktaken/shared'
import type { OverviewTrendMetric } from '~/lib/overview-charts'
import { useElementSize } from '@vueuse/core'
import { useId, useTemplateRef } from 'vue'
import { useOverviewLinePlot } from '~/composables/shared/useOverviewLinePlot'
import { OVERVIEW_PLOT_HEIGHT, TREND_PLOT_PAD as PAD } from '~/lib/overview-charts'

const props = withDefaults(
  defineProps<{
    points: OverviewTrendPoint[]
    previousPoints: OverviewTrendPoint[]
    bucket: '1h' | '1d'
    range: OverviewTrendRange
    generatedAt: string
    metric: OverviewTrendMetric
    height?: number
  }>(),
  { height: OVERVIEW_PLOT_HEIGHT }
)

const gradientId = `overview-trend-area-${useId()}`
const rootRef = useTemplateRef<HTMLElement>('root')
const { width } = useElementSize(rootRef)

const {
  activeIndex,
  chart,
  animatedCurrentYs,
  animatedPreviousYs,
  linePath,
  areaPath,
  previousLinePath,
  showPassiveDots,
  activePoint,
  activePreviousPoint,
  tooltipHeading,
  tooltipBadge,
  tooltipRows,
  handlePointerMove,
  step,
} = useOverviewLinePlot(props, width, rootRef)
</script>

<template>
  <div
    ref="root"
    class="relative w-full min-w-0 rounded-[4px]"
    :style="{ height: `${height}px` }"
    tabindex="0"
    role="group"
    aria-label="周期用量折线图，用左右方向键查看各时段数据"
    @pointermove="handlePointerMove"
    @pointerleave="activeIndex = null"
    @blur="activeIndex = null"
    @keydown.left.prevent="step(-1)"
    @keydown.right.prevent="step(1)"
    @keydown.esc="activeIndex = null"
  >
    <svg v-if="width > 0" :width="width" :height="height" class="block overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--ds-series-1)" stop-opacity="0.14" />
          <stop offset="100%" stop-color="var(--ds-series-1)" stop-opacity="0" />
        </linearGradient>
      </defs>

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
        v-for="tick in chart.xTicks" :key="`${tick.x}-${tick.label}`" :x="tick.x" :y="height - 6"
        :text-anchor="tick.anchor" class="ds-num fill-muted-foreground text-xs"
      >
        {{ tick.label }}
      </text>

      <path v-if="areaPath" :d="areaPath" :fill="`url(#${gradientId})`" />
      <path
        v-if="previousLinePath" :d="previousLinePath" fill="none"
        stroke="var(--ds-series-1)" stroke-width="1.75" stroke-dasharray="5 5" opacity="0.45"
        stroke-linecap="round" stroke-linejoin="round"
      />
      <circle
        v-if="chart.previousPoints.length === 1 && chart.previousPoints[0]"
        :cx="chart.previousPoints[0].x" :cy="animatedPreviousYs[0] ?? chart.previousPoints[0].y" r="3"
        fill="var(--ds-series-1)" opacity="0.45" stroke="var(--chart-dot-stroke)" stroke-width="1.5"
      />
      <line
        v-if="activePoint" x1="0" x2="0" :y1="PAD.top" :y2="chart.baseline"
        stroke="var(--chart-crosshair-color)"
        class="transition-transform duration-100 ease-out"
        :style="{ transform: `translateX(${activePoint.x}px)` }"
      />
      <path
        v-if="linePath" :d="linePath" fill="none"
        stroke="var(--ds-series-1)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      />
      <template v-if="showPassiveDots">
        <circle
          v-for="pt in chart.points" :key="pt.point.bucketStart"
          :cx="pt.x" :cy="animatedCurrentYs[pt.index] ?? pt.y"
          :r="activeIndex === pt.index ? 5 : 3"
          fill="var(--ds-series-1)" stroke="var(--chart-dot-stroke)"
          :stroke-width="activeIndex === pt.index ? 2 : 1.5"
        />
      </template>
      <circle
        v-if="!showPassiveDots && activePoint" :cx="activePoint.x" :cy="activePoint.y" r="4.5"
        fill="var(--ds-series-1)" stroke="var(--chart-dot-stroke)" stroke-width="2"
      />
      <circle
        v-if="activePreviousPoint" :cx="activePreviousPoint.x" :cy="activePreviousPoint.y" r="3.5"
        fill="var(--ds-series-1)" opacity="0.55" stroke="var(--chart-dot-stroke)" stroke-width="1.5"
      />
    </svg>

    <OverviewChartTooltip
      v-if="activePoint" :heading="tooltipHeading" :badge="tooltipBadge" :rows="tooltipRows"
      :anchor-x="activePoint.x" :anchor-y="activePoint.y"
      :container-width="width" :container-height="height"
    />
  </div>
</template>
