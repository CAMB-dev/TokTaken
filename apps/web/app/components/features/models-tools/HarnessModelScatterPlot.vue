<script setup lang="ts">
import type { PersonalHarnessModelPoint } from '@toktaken/shared'
import type {
  ScatterAxisMetric,
  ScatterScaleMode,
  ScatterSizeMetric,
} from '~/lib/models-tools-scatter'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef } from 'vue'
import { useAnimatedScatterBubbles } from '~/composables/shared/useAnimatedScatterBubbles'
import {
  buildScatterPlotGeometry,
  buildScatterTooltipRows,
  SCATTER_AXIS_META,
  SCATTER_SIZE_OPTIONS,
} from '~/lib/models-tools-scatter'

const props = withDefaults(
  defineProps<{
    points: PersonalHarnessModelPoint[]
    harnessColorMap: ReadonlyMap<string, string>
    highlightedHarness: string | null
    selectedHarness: string | null
    selectedModel: string | null
    height?: number
  }>(),
  { height: 300 }
)

const emit = defineEmits<{ selectPoint: [point: PersonalHarnessModelPoint] }>()

const xMetric = defineModel<ScatterAxisMetric>('xMetric', { required: true })
const yMetric = defineModel<ScatterAxisMetric>('yMetric', { required: true })
const sizeMetric = defineModel<ScatterSizeMetric>('sizeMetric', { required: true })
const scaleMode = defineModel<ScatterScaleMode>('scaleMode', { required: true })

const hostRef = useTemplateRef<HTMLElement>('host')
const { width: hostWidth } = useElementSize(hostRef)
const svgWidth = computed(() => Math.max(320, Math.round(hostWidth.value || 680)))
const sizeKey = computed(() => `${svgWidth.value}x${props.height}`)

const geometry = computed(() =>
  buildScatterPlotGeometry({
    points: props.points,
    harnessColorMap: props.harnessColorMap,
    xMetric: xMetric.value,
    yMetric: yMetric.value,
    sizeMetric: sizeMetric.value,
    scaleMode: scaleMode.value,
    width: svgWidth.value,
    height: props.height,
  })
)

const { animatedBubbles } = useAnimatedScatterBubbles(
  computed(() => geometry.value.bubbles),
  sizeKey
)

const activeKey = ref<string | null>(null)
const activeBubble = computed(
  () => animatedBubbles.value.find((item) => item.key === activeKey.value) ?? null
)
const tooltipRows = computed(() =>
  activeBubble.value
    ? buildScatterTooltipRows(activeBubble.value, xMetric.value, yMetric.value, sizeMetric.value)
    : []
)

const xAxisTitle = computed(() => {
  const base = SCATTER_AXIS_META[xMetric.value].axisLabel
  return geometry.value.effectiveXScale === 'log' ? `${base} · 对数` : base
})
const yAxisTitle = computed(() => {
  const base = SCATTER_AXIS_META[yMetric.value].axisLabel
  return geometry.value.effectiveYScale === 'log' ? `${base} · 对数` : base
})
const sizeTriggerLabel = computed(() => {
  const label = SCATTER_SIZE_OPTIONS.find((opt) => opt.value === sizeMetric.value)?.label ?? '累计耗时'
  return `气泡大小 · ${label}`
})

function isPointSelected(point: PersonalHarnessModelPoint): boolean {
  return props.selectedHarness === point.harness && props.selectedModel === point.model
}

function bubbleFillOpacity(key: string, harness: string, baseOpacity: number): number {
  if (activeKey.value) return activeKey.value === key ? 0.9 * baseOpacity : 0.22 * baseOpacity
  if (props.highlightedHarness) {
    return props.highlightedHarness === harness ? 0.88 * baseOpacity : 0.14 * baseOpacity
  }
  return 0.72 * baseOpacity
}

function onBubbleKeydown(event: KeyboardEvent, index: number, point: PersonalHarnessModelPoint) {
  const list = animatedBubbles.value
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    emit('selectPoint', point)
  } else if (event.key === 'Escape') {
    activeKey.value = null
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    event.preventDefault()
    activeKey.value = list[(index + 1) % list.length]?.key ?? null
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    event.preventDefault()
    activeKey.value = list[(index - 1 + list.length) % list.length]?.key ?? null
  }
}
</script>

<template>
  <div class="w-full select-none">
    <!-- Y-axis (top-left) & Bubble size (top-right) inline dimension triggers -->
    <div class="flex flex-wrap items-center justify-between gap-2 pl-[60px] pr-[24px]">
      <HarnessModelScatterAxisMenu
        v-model:x-metric="xMetric"
        v-model:y-metric="yMetric"
        v-model:size-metric="sizeMetric"
        v-model:scale-mode="scaleMode"
        initial-tab="y"
        align="start"
        :trigger-label="yAxisTitle"
        :label="`更改纵轴维度（当前：${yAxisTitle}）`"
      />
      <HarnessModelScatterAxisMenu
        v-model:x-metric="xMetric"
        v-model:y-metric="yMetric"
        v-model:size-metric="sizeMetric"
        v-model:scale-mode="scaleMode"
        initial-tab="size"
        align="end"
        :trigger-label="sizeTriggerLabel"
        :label="`更改气泡大小与坐标维度（当前：${sizeTriggerLabel}）`"
      />
    </div>

    <div ref="host" class="relative w-full" @mouseleave="activeKey = null">
      <div
        v-if="geometry.bubbles.length === 0"
        class="flex flex-col items-center justify-center gap-1.5 text-center"
        :style="{ height: `${height}px` }"
      >
        <GoogleIcon name="scatter_plot" :size="24" class="text-muted-foreground" />
        <p class="ds-caption">当前维度下暂无有效散点数据</p>
        <p v-if="geometry.omittedCount > 0" class="ds-micro text-muted-foreground">
          已过滤 {{ geometry.omittedCount }} 组缺少有效耗时的历史记录，可点击坐标轴切换其他维度
        </p>
      </div>

      <svg
        v-else
        :width="geometry.width"
        :height="geometry.height"
        :viewBox="`0 0 ${geometry.width} ${geometry.height}`"
        class="block w-full overflow-visible"
        role="img"
        :aria-label="`Harness 与模型散点图：横轴 ${xAxisTitle}，纵轴 ${yAxisTitle}`"
      >
        <HarnessModelScatterAxes :geometry="geometry" />

        <g v-if="activeBubble" class="pointer-events-none">
          <line
            :x1="activeBubble.cx"
            :x2="activeBubble.cx"
            :y1="geometry.plotTop"
            :y2="geometry.plotBottom"
            stroke="var(--chart-crosshair-color)"
            stroke-width="1"
            stroke-dasharray="3 3"
            opacity="0.24"
          />
          <line
            :x1="geometry.plotLeft"
            :x2="geometry.plotRight"
            :y1="activeBubble.cy"
            :y2="activeBubble.cy"
            stroke="var(--chart-crosshair-color)"
            stroke-width="1"
            stroke-dasharray="3 3"
            opacity="0.24"
          />
        </g>

        <g
          v-for="(bubble, idx) in animatedBubbles"
          :key="bubble.key"
          role="button"
          tabindex="0"
          class="cursor-pointer outline-none"
          :aria-label="`${bubble.point.harness} · ${bubble.point.model}`"
          @mouseenter="activeKey = bubble.key"
          @mouseleave="activeKey === bubble.key && (activeKey = null)"
          @focus="activeKey = bubble.key"
          @blur="activeKey === bubble.key && (activeKey = null)"
          @click="emit('selectPoint', bubble.point)"
          @keydown="onBubbleKeydown($event, idx, bubble.point)"
        >
          <circle
            v-if="activeKey === bubble.key || isPointSelected(bubble.point)"
            :cx="bubble.cx"
            :cy="bubble.cy"
            :r="bubble.r + 3.5"
            fill="none"
            :stroke="bubble.harnessColor"
            stroke-width="1.5"
            opacity="0.55"
            class="pointer-events-none"
          />
          <circle
            :cx="bubble.cx"
            :cy="bubble.cy"
            :r="bubble.r"
            :fill="bubble.harnessColor"
            :fill-opacity="bubbleFillOpacity(bubble.key, bubble.point.harness, bubble.opacity)"
            :stroke="activeKey === bubble.key ? bubble.harnessColor : 'var(--chart-dot-stroke)'"
            :stroke-width="activeKey === bubble.key ? 2 : 1.5"
            :stroke-dasharray="bubble.missingSizeSignal ? '2 2' : undefined"
          />
        </g>

        <g class="pointer-events-none">
          <text
            v-for="label in geometry.labels"
            :key="`lbl-${label.key}`"
            :x="label.x"
            :y="label.y"
            :text-anchor="label.anchor"
            :opacity="activeKey && activeKey !== label.key ? 0.25 : 0.85"
            class="fill-(--md-sys-color-on-surface-variant) text-[11px]"
          >
            {{ label.text }}
          </text>
        </g>
      </svg>

      <OverviewChartTooltip
        v-if="activeBubble"
        :heading="activeBubble.point.model"
        :badge="activeBubble.point.harness"
        :rows="tooltipRows"
        :anchor-x="activeBubble.cx"
        :anchor-y="activeBubble.cy"
        :container-width="geometry.width"
        :container-height="geometry.height"
      />
    </div>

    <!-- X-axis inline dimension trigger -->
    <div class="mt-0.5 flex items-center justify-end gap-3 pr-[24px]">
      <span v-if="geometry.bubbles.length > 0 && geometry.omittedCount > 0" class="ds-micro text-muted-foreground">
        已隐藏 {{ geometry.omittedCount }} 组当前维度无有效数据的组合
      </span>
      <HarnessModelScatterAxisMenu
        v-model:x-metric="xMetric"
        v-model:y-metric="yMetric"
        v-model:size-metric="sizeMetric"
        v-model:scale-mode="scaleMode"
        initial-tab="x"
        align="end"
        :trigger-label="xAxisTitle"
        :label="`更改横轴维度（当前：${xAxisTitle}）`"
      />
    </div>
  </div>
</template>
