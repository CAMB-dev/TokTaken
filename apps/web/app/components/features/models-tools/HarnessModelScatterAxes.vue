<script setup lang="ts">
import type { ScatterPlotGeometry } from '~/lib/models-tools-scatter'

defineProps<{
  geometry: ScatterPlotGeometry
}>()
</script>

<template>
  <g class="pointer-events-none">
    <!-- Horizontal grid lines & Y ticks -->
    <g v-for="(tick, idx) in geometry.yTicks" :key="`y-${tick.value}-${idx}`">
      <line
        :x1="geometry.plotLeft"
        :x2="geometry.plotRight"
        :y1="tick.pos"
        :y2="tick.pos"
        :stroke="idx === 0 ? 'var(--chart-axis-color)' : 'var(--chart-grid-color)'"
        stroke-width="1"
      />
      <text
        :x="geometry.plotLeft - 10"
        :y="tick.pos + 4"
        text-anchor="end"
        class="ds-num fill-(--chart-tick-color) text-[11px]"
      >
        {{ tick.label }}
      </text>
    </g>

    <!-- Vertical grid lines & X ticks -->
    <g v-for="(tick, idx) in geometry.xTicks" :key="`x-${tick.value}-${idx}`">
      <line
        v-if="idx > 0"
        :x1="tick.pos"
        :x2="tick.pos"
        :y1="geometry.plotTop"
        :y2="geometry.plotBottom"
        stroke="var(--chart-grid-color)"
        stroke-width="1"
        stroke-dasharray="2 3"
      />
      <text
        :x="tick.pos"
        :y="geometry.plotBottom + 18"
        text-anchor="middle"
        class="ds-num fill-(--chart-tick-color) text-[11px]"
      >
        {{ tick.label }}
      </text>
    </g>

    <!-- Reference guides: avg unit-price slope or mean crosshairs -->
    <g v-if="geometry.referenceGuide?.slopeLine">
      <line
        :x1="geometry.referenceGuide.slopeLine.x1"
        :y1="geometry.referenceGuide.slopeLine.y1"
        :x2="geometry.referenceGuide.slopeLine.x2"
        :y2="geometry.referenceGuide.slopeLine.y2"
        stroke="var(--md-sys-color-outline)"
        stroke-width="1"
        stroke-dasharray="4 4"
        opacity="0.55"
      />
      <text
        :x="geometry.referenceGuide.slopeLine.labelX"
        :y="geometry.referenceGuide.slopeLine.labelY"
        text-anchor="end"
        class="ds-num fill-(--chart-tick-color) text-[11px]"
      >
        {{ geometry.referenceGuide.slopeLine.label }}
      </text>
    </g>
    <g v-else-if="geometry.referenceGuide">
      <line
        v-if="geometry.referenceGuide.meanXLine"
        :x1="geometry.referenceGuide.meanXLine.x"
        :x2="geometry.referenceGuide.meanXLine.x"
        :y1="geometry.plotTop"
        :y2="geometry.plotBottom"
        stroke="var(--md-sys-color-outline)"
        stroke-width="1"
        stroke-dasharray="4 4"
        opacity="0.45"
      />
      <line
        v-if="geometry.referenceGuide.meanYLine"
        :x1="geometry.plotLeft"
        :x2="geometry.plotRight"
        :y1="geometry.referenceGuide.meanYLine.y"
        :y2="geometry.referenceGuide.meanYLine.y"
        stroke="var(--md-sys-color-outline)"
        stroke-width="1"
        stroke-dasharray="4 4"
        opacity="0.45"
      />
    </g>
  </g>
</template>
