<script setup lang="ts">
import type { PublicLeaderboardSortBy, PublicLeaderboardStackedSeries } from '@toktaken/shared'
import type { StackedScaleMode } from '~/lib/leaderboard-stacked-chart'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import {
  buildSeriesVisualMap,
  buildStackedBarsGeometry,
  buildStackedTooltipRows,
  buildTopRoundedRectPath,
  formatStackedMetricValue,
  formatStackedTooltipHeading,
  STACKED_CHART_HEIGHT,
  STACKED_CHART_PAD as PAD,
  stackedChartCaption,
} from '~/lib/leaderboard-stacked-chart'

const hoveredKey = defineModel<string | null>('hoveredKey', { default: null })

const props = defineProps<{
  data: PublicLeaderboardStackedSeries
  dimension: 'model' | 'harness'
  sortBy: PublicLeaderboardSortBy
}>()

const hatchPatternId = `stacked-other-hatch-${useId()}`
const rootRef = useTemplateRef<HTMLElement>('root')
const { width } = useElementSize(rootRef)
const scaleMode = ref<StackedScaleMode>('linear')
const activeColumnIndex = ref<number | null>(null)

const chart = computed(() =>
  buildStackedBarsGeometry({
    data: props.data,
    sortBy: props.sortBy,
    scaleMode: scaleMode.value,
    width: width.value,
    height: STACKED_CHART_HEIGHT,
  })
)

const legendItems = computed(() => Array.from(buildSeriesVisualMap(props.data.series).values()))

const caption = computed(() =>
  stackedChartCaption(props.dimension, props.data.bucket, props.sortBy)
)

const activeColumn = computed(() =>
  activeColumnIndex.value !== null ? (chart.value.columns[activeColumnIndex.value] ?? null) : null
)

const tooltipHeading = computed(() =>
  activeColumn.value ? formatStackedTooltipHeading(activeColumn.value.label, props.data.bucket) : ''
)

const tooltipTotalText = computed(() =>
  activeColumn.value ? formatStackedMetricValue(activeColumn.value.totalValue, props.sortBy) : ''
)

const tooltipRows = computed(() =>
  activeColumn.value ? buildStackedTooltipRows(activeColumn.value, props.sortBy) : []
)

watch(
  () => [props.data.bucket, props.data.points.length, props.dimension, props.sortBy] as const,
  () => {
    activeColumnIndex.value = null
  }
)

function segmentOpacity(columnIndex: number, segKey: string): number {
  if (hoveredKey.value) {
    return hoveredKey.value === segKey ? 1 : 0.2
  }
  if (activeColumnIndex.value !== null) {
    return activeColumnIndex.value === columnIndex ? 1 : 0.55
  }
  return 1
}

function handlePointerMove(event: PointerEvent) {
  if (!chart.value.columns.length || chart.value.slotWidth <= 0) return
  const left = rootRef.value?.getBoundingClientRect().left ?? 0
  const relX = event.clientX - left - chart.value.plotLeft
  const idx = Math.floor(relX / chart.value.slotWidth)
  activeColumnIndex.value = idx >= 0 && idx < chart.value.columns.length ? idx : null
}

function stepColumn(delta: number) {
  const len = chart.value.columns.length
  if (!len) return
  const from = activeColumnIndex.value ?? (delta > 0 ? -1 : len)
  activeColumnIndex.value = Math.max(0, Math.min(len - 1, from + delta))
}
</script>

<template>
  <div class="border-b border-(--md-sys-color-outline-variant)/60 px-6 pt-4 pb-5">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p class="ds-micro text-muted-foreground">{{ caption }}</p>

      <div
        class="inline-flex items-center rounded-full bg-(--md-sys-color-surface-container-low) p-0.5"
        role="group"
        aria-label="纵轴刻度模式"
      >
        <button
          v-for="mode in ([{ value: 'linear', label: '线性' }, { value: 'log', label: '对数' }] as const)"
          :key="mode.value"
          type="button"
          :aria-pressed="scaleMode === mode.value"
          :class="[
            'inline-flex h-6 items-center rounded-full px-2.5 text-[12px] transition-colors',
            scaleMode === mode.value
              ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="scaleMode = mode.value"
        >
          {{ mode.label }}
        </button>
      </div>
    </div>

    <div
      ref="root"
      class="relative w-full min-w-0 rounded-[4px]"
      :style="{ height: `${STACKED_CHART_HEIGHT}px` }"
      tabindex="0"
      role="group"
      :aria-label="`${caption}堆叠柱状图，可使用左右方向键切换时段`"
      @pointermove="handlePointerMove"
      @pointerleave="activeColumnIndex = null"
      @blur="activeColumnIndex = null"
      @keydown.left.prevent="stepColumn(-1)"
      @keydown.right.prevent="stepColumn(1)"
      @keydown.esc="activeColumnIndex = null"
    >
      <svg v-if="width > 0" :width="width" :height="STACKED_CHART_HEIGHT" class="block overflow-visible" aria-hidden="true">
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
          :x="activeColumn.slotLeft"
          :y="PAD.top"
          :width="activeColumn.slotWidth"
          :height="Math.max(0, chart.baseline - PAD.top)"
          rx="4"
          fill="var(--md-sys-color-surface-container-high)"
          opacity="0.65"
        />

        <g v-for="col in chart.columns" :key="col.bucketStart">
          <template v-if="col.segments.length > 0">
            <template v-for="seg in col.segments" :key="seg.key">
              <path
                v-if="seg.isTopmost"
                :d="buildTopRoundedRectPath(col.x, seg.y, chart.barWidth, seg.height, 2.5)"
                :fill="seg.isOther ? `url(#${hatchPatternId})` : seg.color"
                :opacity="segmentOpacity(col.index, seg.key)"
                class="transition-opacity duration-150 ease-out"
              />
              <rect
                v-else
                :x="col.x" :y="seg.y" :width="chart.barWidth" :height="seg.height"
                :fill="seg.isOther ? `url(#${hatchPatternId})` : seg.color"
                :opacity="segmentOpacity(col.index, seg.key)"
                class="transition-opacity duration-150 ease-out"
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
          :x="tick.x" :y="STACKED_CHART_HEIGHT - 6" :text-anchor="tick.anchor"
          class="ds-num fill-muted-foreground text-xs"
        >
          {{ tick.label }}
        </text>
      </svg>

      <ConsoleLeaderboardStackedTooltip
        v-if="activeColumn"
        :heading="tooltipHeading"
        :total-text="tooltipTotalText"
        :rows="tooltipRows"
        :anchor-x="activeColumn.cx"
        :anchor-y="activeColumn.totalHeight > 0 ? activeColumn.topY : chart.baseline - 48"
        :container-width="width"
        :container-height="STACKED_CHART_HEIGHT"
      />
    </div>

    <ConsoleLeaderboardStackedLegend v-model:hovered-key="hoveredKey" :items="legendItems" />
  </div>
</template>
