<script setup lang="ts">
import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import { computed, ref } from 'vue'
import {
  buildTrendChartGeometry,
  TREND_CHART_PAD as PAD,
  TREND_CHART_PLOT_H as PLOT_H,
  TREND_CHART_VIEW_H as VIEW_H,
  TREND_CHART_VIEW_W as VIEW_W,
} from '~/lib/telemetry-chart'

const props = defineProps<{
  points: TelemetryTimeSeriesPoint[]
  bucket: TimeBucketInterval
  mode: 'tokens' | 'requests'
}>()

const activeIndex = ref<number | null>(null)
const chart = computed(() => buildTrendChartGeometry(props.points, props.bucket, props.mode))

const hoveredPoint = computed(() =>
  activeIndex.value !== null ? (props.points[activeIndex.value] ?? null) : null
)
const hoveredAnchorPct = computed(() => {
  if (activeIndex.value === null || props.points.length === 0) return 50
  return ((activeIndex.value + 0.5) / props.points.length) * 100
})
</script>

<template>
  <div class="relative w-full" @mouseleave="activeIndex = null">
    <TokenTrendTooltip
      v-if="hoveredPoint"
      :point="hoveredPoint"
      :bucket="bucket"
      :mode="mode"
      :anchor-percent="hoveredAnchorPct"
    />

    <svg
      :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
      class="h-64 w-full select-none overflow-visible"
      role="img"
      aria-label="Token 消耗与请求延迟趋势图"
    >
      <g v-for="(tick, idx) in chart.yTicks" :key="idx">
        <line
          :x1="PAD.left" :x2="VIEW_W - PAD.right" :y1="tick.y" :y2="tick.y"
          stroke="var(--border)" stroke-dasharray="3 3" stroke-width="1"
        />
        <text
          :x="PAD.left - 8" :y="tick.y + 4" text-anchor="end"
          fill="var(--muted-foreground)" class="font-mono text-[10px] tabular-nums"
        >
          {{ tick.primaryLabel }}
        </text>
        <text
          v-if="mode === 'requests'"
          :x="VIEW_W - PAD.right + 8" :y="tick.y + 4" text-anchor="start"
          fill="var(--muted-foreground)" class="font-mono text-[10px] tabular-nums"
        >
          {{ tick.secondaryLabel }}
        </text>
      </g>

      <g v-for="bar in chart.bars" :key="bar.idx">
        <rect
          v-if="activeIndex === bar.idx"
          :x="bar.slotX" :y="PAD.top" :width="chart.slotWidth" :height="PLOT_H"
          fill="var(--secondary)" fill-opacity="0.55" rx="4"
        />
        <template v-if="mode === 'tokens'">
          <rect
            v-for="(seg, sIdx) in bar.segments" :key="sIdx"
            :x="bar.x" :y="seg.y" :width="chart.barWidth" :height="Math.max(0, seg.h)"
            :fill="seg.fill" rx="1.5"
          />
        </template>
        <rect
          v-else
          :x="bar.x" :y="bar.reqY" :width="chart.barWidth" :height="Math.max(0, bar.reqH)"
          fill="var(--chart-1)" fill-opacity="0.55" rx="2"
        />
      </g>

      <template v-if="mode === 'requests'">
        <path
          v-if="chart.latencyPath" :d="chart.latencyPath" fill="none"
          stroke="var(--chart-4)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"
        />
        <path
          v-if="chart.ttftPath" :d="chart.ttftPath" fill="none" stroke-dasharray="4 3"
          stroke="var(--chart-5)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
        />
      </template>

      <text
        v-for="tick in chart.xTicks" :key="tick.idx"
        :x="tick.x" :y="VIEW_H - 10" text-anchor="middle"
        fill="var(--muted-foreground)" class="font-mono text-[10px] tabular-nums"
      >
        {{ tick.label }}
      </text>

      <rect
        v-for="bar in chart.bars" :key="`hit-${bar.idx}`"
        :x="bar.slotX" :y="PAD.top" :width="chart.slotWidth" :height="PLOT_H"
        fill="transparent" class="cursor-crosshair"
        @mouseenter="activeIndex = bar.idx"
      />
    </svg>
  </div>
</template>
