<script setup lang="ts">
import type {
  OrganizationTrendsStackDimension,
  OrganizationTrendsStackedSeries,
  OrganizationTrendsStackMetric,
} from '@toktaken/shared'
import type { OrganizationTrendsScaleMode } from '~/lib/organization-trends-charts'
import { useElementSize } from '@vueuse/core'
import { useId, useTemplateRef } from 'vue'
import { useOrganizationTrendsStackedPlot } from '~/composables/shared/useOrganizationTrendsStackedPlot'
import {
  buildTopRoundedRectPath,
  ORG_TRENDS_STACK_PAD as PAD,
  ORG_TRENDS_STACK_PLOT_HEIGHT as HEIGHT,
} from '~/lib/organization-trends-charts'

const hoveredKey = defineModel<string | null>('hoveredKey', { default: null })

const props = defineProps<{
  data: OrganizationTrendsStackedSeries
  dimension: OrganizationTrendsStackDimension
  metric: OrganizationTrendsStackMetric
  scaleMode: OrganizationTrendsScaleMode
}>()

const hatchPatternId = `org-trends-hatch-${useId()}`
const rootRef = useTemplateRef<HTMLElement>('root')
const { width } = useElementSize(rootRef)

const {
  activeColumnIndex,
  chart,
  activeColumn,
  tooltipHeading,
  tooltipTotalText,
  tooltipRows,
  resolveSegmentRect,
  segmentOpacity,
  handlePointerMove,
  stepColumn,
} = useOrganizationTrendsStackedPlot(props, width, rootRef, hoveredKey)
</script>

<template>
  <div
    ref="root"
    class="relative w-full min-w-0 rounded-[4px]"
    :style="{ height: `${HEIGHT}px` }"
    tabindex="0"
    role="group"
    aria-label="52 周技术栈演进堆叠柱状图，可使用左右方向键切换 7 日窗口"
    @pointermove="handlePointerMove"
    @pointerleave="activeColumnIndex = null"
    @blur="activeColumnIndex = null"
    @keydown.left.prevent="stepColumn(-1)"
    @keydown.right.prevent="stepColumn(1)"
    @keydown.esc="activeColumnIndex = null"
  >
    <svg v-if="width > 0" :width="width" :height="HEIGHT" class="block overflow-visible" aria-hidden="true">
      <defs>
        <pattern :id="hatchPatternId" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="var(--md-sys-color-surface-container-highest)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--md-sys-color-outline-variant)" stroke-width="2" />
        </pattern>
      </defs>

      <g v-for="tick in chart.yTicks" :key="`${tick.y}-${tick.label}`">
        <line
          :x1="PAD.left" :x2="width - PAD.right" :y1="tick.y" :y2="tick.y"
          :stroke="Math.abs(tick.y - chart.baseline) < 0.5 ? 'var(--chart-axis-color)' : 'var(--chart-grid-color)'"
        />
        <text :x="PAD.left - 8" :y="tick.y + 4" text-anchor="end" class="ds-num fill-muted-foreground text-xs">
          {{ tick.label }}
        </text>
      </g>

      <rect
        v-if="activeColumn"
        :x="activeColumn.slotLeft" :y="PAD.top" :width="activeColumn.slotWidth"
        :height="Math.max(0, chart.baseline - PAD.top)" rx="3"
        fill="var(--md-sys-color-surface-container-high)" opacity="0.7"
      />

      <g v-for="col in chart.columns" :key="col.bucketStart">
        <template v-if="col.segments.length > 0">
          <template v-for="seg in col.segments" :key="seg.key">
            <path
              v-if="seg.isTopmost"
              :d="buildTopRoundedRectPath(col.x, resolveSegmentRect(col, seg).y, chart.barWidth, resolveSegmentRect(col, seg).height, 2.5)"
              :fill="seg.isOther ? `url(#${hatchPatternId})` : seg.color"
              :opacity="segmentOpacity(col.index, seg.key)"
            />
            <rect
              v-else
              :x="col.x" :y="resolveSegmentRect(col, seg).y"
              :width="chart.barWidth" :height="resolveSegmentRect(col, seg).height"
              :fill="seg.isOther ? `url(#${hatchPatternId})` : seg.color"
              :opacity="segmentOpacity(col.index, seg.key)"
            />
          </template>
        </template>
        <rect
          v-else
          :x="col.x" :y="chart.baseline - 1.5" :width="chart.barWidth" height="1.5" rx="0.75"
          :fill="activeColumnIndex === col.index ? 'var(--md-sys-color-outline)' : 'var(--chart-grid-color)'"
        />
      </g>

      <text
        v-for="tick in chart.xTicks" :key="`${tick.x}-${tick.label}`"
        :x="tick.x" :y="HEIGHT - 6" :text-anchor="tick.anchor"
        class="ds-num fill-muted-foreground text-xs"
      >
        {{ tick.label }}
      </text>
    </svg>

    <OrganizationTrendsStackedTooltip
      v-if="activeColumn"
      :heading="tooltipHeading" :total-text="tooltipTotalText" :rows="tooltipRows"
      :anchor-x="activeColumn.cx"
      :anchor-y="activeColumn.totalHeight > 0 ? activeColumn.topY : chart.baseline - 48"
      :container-width="width" :container-height="HEIGHT"
    />
  </div>
</template>
