<script setup lang="ts">
import type { OverviewRankingSortBy, PersonalHarnessModelPoint } from '@toktaken/shared'
import type { HarnessModelTableSortKey, SortDirection } from '~/lib/models-tools'
import type {
  ScatterAxisMetric,
  ScatterScaleMode,
  ScatterSizeMetric,
} from '~/lib/models-tools-scatter'
import { computed, ref } from 'vue'
import { sortHarnessModelsForTable } from '~/lib/models-tools'
import { buildHarnessLegend } from '~/lib/models-tools-scatter'
import { formatExactNumber } from '~/lib/telemetry-format'

const props = defineProps<{
  points: PersonalHarnessModelPoint[]
  selectedHarness: string | null
  selectedModel: string | null
  isFetching?: boolean
}>()

const emit = defineEmits<{
  toggleHarness: [harness: string]
  toggleHarnessModel: [harness: string, model: string]
}>()

const xMetric = ref<ScatterAxisMetric>('totalTokens')
const yMetric = ref<ScatterAxisMetric>('estimatedCostUsd')
const sizeMetric = ref<ScatterSizeMetric>('totalDurationMs')
const scaleMode = ref<ScatterScaleMode>('linear')
const hoveredHarness = ref<string | null>(null)
const sortKey = ref<HarnessModelTableSortKey>('tokens')
const sortDirection = ref<SortDirection>('desc')
const shareMetric = ref<OverviewRankingSortBy>('tokens')

const harnessLegend = computed(() => buildHarnessLegend(props.points))

const harnessColorMap = computed(() => {
  const map = new Map<string, string>()
  for (const item of harnessLegend.value) {
    map.set(item.harness, item.color)
  }
  return map
})

const topPairKey = computed(() => {
  let best: PersonalHarnessModelPoint | null = null
  for (const point of props.points) {
    if (!best || point.totalTokens > best.totalTokens) best = point
  }
  return best?.key ?? null
})

const sortedRows = computed(() =>
  sortHarnessModelsForTable(props.points, sortKey.value, sortDirection.value)
)

function handleSelectPoint(point: PersonalHarnessModelPoint) {
  emit('toggleHarnessModel', point.harness, point.model)
}

function handleSort(key: HarnessModelTableSortKey) {
  if (key === 'tokens' || key === 'cost') {
    shareMetric.value = key
  }
  if (sortKey.value === key) {
    sortDirection.value = sortDirection.value === 'desc' ? 'asc' : 'desc'
  } else {
    sortKey.value = key
    sortDirection.value = 'desc'
  }
}
</script>

<template>
  <article class="ds-card ds-card--pad flex flex-col pt-[18px]" aria-label="Harness 与模型分析">
    <header class="flex items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2.5">
        <div class="ds-card__head min-w-0">
          <span class="ds-card__icon">
            <GoogleIcon name="scatter_plot" :size="20" />
          </span>
          <h2 class="ds-card__title truncate">Harness × 模型</h2>
        </div>
        <span v-if="points.length > 0" class="ds-micro ds-num text-muted-foreground">
          共 {{ formatExactNumber(points.length) }} 组
        </span>
      </div>

      <div v-if="isFetching" class="flex shrink-0 items-center">
        <SpinnerIcon :size="16" class="text-muted-foreground" />
      </div>
    </header>

    <div v-if="points.length === 0" class="mt-2 flex min-h-[260px] items-center justify-center">
      <span class="ds-micro text-muted-foreground">当前筛选条件下暂无 Harness 与模型组合记录</span>
    </div>

    <template v-else>
      <div class="mt-2">
        <HarnessModelScatterPlot
          v-model:x-metric="xMetric"
          v-model:y-metric="yMetric"
          v-model:size-metric="sizeMetric"
          v-model:scale-mode="scaleMode"
          :points="points"
          :harness-color-map="harnessColorMap"
          :highlighted-harness="hoveredHarness"
          :selected-harness="selectedHarness"
          :selected-model="selectedModel"
          @select-point="handleSelectPoint"
        />
      </div>

      <div
        v-if="harnessLegend.length > 0"
        class="mt-2 flex flex-wrap items-center justify-start"
      >
        <div
          class="ds-legend"
          aria-label="Harness 颜色图例"
          @mouseleave="hoveredHarness = null"
        >
          <button
            v-for="item in harnessLegend"
            :key="item.harness"
            type="button"
            class="ds-legend__item cursor-pointer transition-opacity hover:text-foreground"
            :class="[
              hoveredHarness && hoveredHarness !== item.harness && 'opacity-40',
              selectedHarness === item.harness && 'font-medium text-foreground',
            ]"
            :title="`点击按 ${item.harness} 筛选（共 ${item.count} 个模型组合）`"
            @mouseenter="hoveredHarness = item.harness"
            @focus="hoveredHarness = item.harness"
            @blur="hoveredHarness = null"
            @click="emit('toggleHarness', item.harness)"
          >
            <span
              class="inline-block size-2.5 shrink-0 rounded-full"
              :style="{ background: item.color }"
              aria-hidden="true"
            />
            <span>{{ item.harness }}</span>
          </button>
        </div>
      </div>

      <div class="mt-5">
        <HarnessModelMetricsTable
          :rows="sortedRows"
          :top-pair-key="topPairKey"
          :selected-harness="selectedHarness"
          :selected-model="selectedModel"
          :harness-color-map="harnessColorMap"
          :share-metric="shareMetric"
          :sort-key="sortKey"
          :sort-direction="sortDirection"
          :is-fetching="isFetching"
          @sort="handleSort"
          @toggle-harness-model="(harness, model) => emit('toggleHarnessModel', harness, model)"
        />
      </div>
    </template>
  </article>
</template>
