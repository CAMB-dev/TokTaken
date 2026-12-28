<script setup lang="ts">
import type { OrganizationTrendsWeeklyPoint } from '@toktaken/shared'
import type { OrganizationTrendsLineMode } from '~/lib/organization-trends-charts'
import { useElementSize } from '@vueuse/core'
import { useId, useTemplateRef } from 'vue'
import { useOrganizationTrendsLinePlot } from '~/composables/shared/useOrganizationTrendsLinePlot'
import {
  ORG_TRENDS_LINE_PAD as PAD,
  ORG_TRENDS_LINE_PLOT_HEIGHT,
} from '~/lib/organization-trends-charts'

const props = withDefaults(
  defineProps<{
    points: OrganizationTrendsWeeklyPoint[]
    mode: OrganizationTrendsLineMode
    memberCount?: number
    height?: number
    ariaLabel?: string
  }>(),
  {
    memberCount: 0,
    height: ORG_TRENDS_LINE_PLOT_HEIGHT,
    ariaLabel: '52 周趋势折线图，用左右方向键查看各 7 日窗口数据',
  }
)

const primaryGradId = `org-trends-primary-${useId()}`
const secondaryGradId = `org-trends-secondary-${useId()}`
const rootRef = useTemplateRef<HTMLElement>('root')
const { width } = useElementSize(rootRef)

const {
  activeIndex,
  chart,
  primaryPaths,
  secondaryPaths,
  activePoint,
  activeSecondaryPoint,
  tooltipHeading,
  tooltipBadge,
  tooltipRows,
  tooltipAnchorY,
  handlePointerMove,
  step,
} = useOrganizationTrendsLinePlot(props, width, rootRef)
</script>

<template>
  <div
    ref="root"
    class="relative w-full min-w-0 rounded-[4px]"
    :style="{ height: `${height}px` }"
    tabindex="0"
    role="group"
    :aria-label="ariaLabel"
    @pointermove="handlePointerMove"
    @pointerleave="activeIndex = null"
    @blur="activeIndex = null"
    @keydown.left.prevent="step(-1)"
    @keydown.right.prevent="step(1)"
    @keydown.esc="activeIndex = null"
  >
    <svg v-if="width > 0" :width="width" :height="height" class="block overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient :id="primaryGradId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="chart.primaryColor" stop-opacity="0.14" />
          <stop offset="100%" :stop-color="chart.primaryColor" stop-opacity="0" />
        </linearGradient>
        <linearGradient v-if="chart.secondaryColor" :id="secondaryGradId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="chart.secondaryColor" stop-opacity="0.10" />
          <stop offset="100%" :stop-color="chart.secondaryColor" stop-opacity="0" />
        </linearGradient>
      </defs>

      <g v-for="tick in chart.yTicks" :key="`${tick.y}-${tick.label}`">
        <line
          :x1="PAD.left" :x2="width - PAD.right" :y1="tick.y" :y2="tick.y"
          :stroke="Math.abs(tick.y - chart.baseline) < 0.5 ? 'var(--chart-axis-color)' : 'var(--chart-grid-color)'"
        />
        <text :x="PAD.left - 10" :y="tick.y + 4" text-anchor="end" class="ds-num fill-muted-foreground text-xs">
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

      <template v-if="chart.secondaryColor">
        <path v-if="secondaryPaths.areaPath" :d="secondaryPaths.areaPath" :fill="`url(#${secondaryGradId})`" />
        <path
          v-if="secondaryPaths.linePath" :d="secondaryPaths.linePath" fill="none"
          :stroke="chart.secondaryColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"
        />
        <circle
          v-for="dot in secondaryPaths.isolatedDots" :key="`sec-${dot.index}`"
          :cx="dot.x" :cy="dot.y" r="3" :fill="chart.secondaryColor"
          stroke="var(--chart-dot-stroke)" stroke-width="1.5"
        />
      </template>

      <path v-if="primaryPaths.areaPath" :d="primaryPaths.areaPath" :fill="`url(#${primaryGradId})`" />
      <path
        v-if="primaryPaths.linePath" :d="primaryPaths.linePath" fill="none"
        :stroke="chart.primaryColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
      />
      <circle
        v-for="dot in primaryPaths.isolatedDots" :key="`pri-${dot.index}`"
        :cx="dot.x" :cy="dot.y" r="3.5" :fill="chart.primaryColor"
        stroke="var(--chart-dot-stroke)" stroke-width="1.5"
      />

      <line
        v-if="activePoint" x1="0" x2="0" :y1="PAD.top" :y2="chart.baseline"
        stroke="var(--chart-crosshair-color)"
        class="transition-transform duration-100 ease-out"
        :style="{ transform: `translateX(${activePoint.x}px)` }"
      />
      <circle
        v-if="activeSecondaryPoint && activeSecondaryPoint.value !== null && chart.secondaryColor"
        :cx="activeSecondaryPoint.x" :cy="activeSecondaryPoint.animatedY" r="4"
        :fill="chart.secondaryColor" stroke="var(--chart-dot-stroke)" stroke-width="2"
      />
      <circle
        v-if="activePoint && activePoint.value !== null"
        :cx="activePoint.x" :cy="activePoint.animatedY" r="4.5"
        :fill="chart.primaryColor" stroke="var(--chart-dot-stroke)" stroke-width="2"
      />
    </svg>

    <OverviewChartTooltip
      v-if="activePoint"
      :heading="tooltipHeading" :badge="tooltipBadge" :rows="tooltipRows"
      :anchor-x="activePoint.x" :anchor-y="tooltipAnchorY"
      :container-width="width" :container-height="height"
    />
  </div>
</template>
