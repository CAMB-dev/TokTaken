<script setup lang="ts">
import type {
  OrganizationTrendsStackDimension,
  OrganizationTrendsStackedSeries,
  OrganizationTrendsStackMetric,
} from '@toktaken/shared'
import type { OrganizationTrendsScaleMode } from '~/lib/organization-trends-charts'
import { computed, nextTick, ref, watch } from 'vue'
import {
  buildTrendsSeriesVisualMap,
  ORG_TRENDS_SCALE_MODE_OPTIONS,
  ORG_TRENDS_STACK_METRIC_OPTIONS,
} from '~/lib/organization-trends-charts'
import { formatExactNumber } from '~/lib/telemetry-format'

const props = defineProps<{
  models: OrganizationTrendsStackedSeries
  harnesses: OrganizationTrendsStackedSeries
  reasoningEfforts: OrganizationTrendsStackedSeries
  isFetching?: boolean
}>()

const dimension = ref<OrganizationTrendsStackDimension>('models')
const metric = ref<OrganizationTrendsStackMetric>('tokens')
const scaleMode = ref<OrganizationTrendsScaleMode>('linear')
const hoveredKey = ref<string | null>(null)

watch(dimension, () => (hoveredKey.value = null))

const tabs = computed(() => [
  { key: 'models' as const, label: '模型趋势', countText: `${formatExactNumber(props.models.totalItemCount)} 个模型` },
  { key: 'harnesses' as const, label: 'Harness 工具趋势', countText: `${formatExactNumber(props.harnesses.totalItemCount)} 个工具` },
  { key: 'reasoningEfforts' as const, label: '推理强度', countText: `${formatExactNumber(props.reasoningEfforts.totalItemCount)} 个档位` },
])

const activeSeries = computed(() =>
  dimension.value === 'harnesses'
    ? props.harnesses
    : dimension.value === 'reasoningEfforts'
      ? props.reasoningEfforts
      : props.models
)

const legendItems = computed(() =>
  Array.from(buildTrendsSeriesVisualMap(activeSeries.value.series, dimension.value).values())
)

function pillClass(active: boolean): string {
  return active
    ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
    : 'text-muted-foreground hover:text-foreground'
}

function onTabKeydown(event: KeyboardEvent, index: number) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const step = event.key === 'ArrowLeft' ? -1 : 1
  const next = tabs.value[(index + step + tabs.value.length) % tabs.value.length]
  if (!next) return
  dimension.value = next.key
  const list = (event.currentTarget as HTMLElement | null)?.parentElement
  void nextTick(() => list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())
}
</script>

<template>
  <section class="ds-card ds-mtc">
    <div class="ds-mtc__head items-center border-b border-(--md-sys-color-outline-variant)/60">
      <div class="ds-mtc__tabs" role="tablist" aria-label="组织技术栈趋势维度">
        <button
          v-for="(tab, index) in tabs" :key="tab.key"
          type="button" role="tab"
          class="ds-mtc__tab min-w-0 px-4 pt-4 pb-3.5"
          :class="{ 'is-active': tab.key === dimension }"
          :aria-selected="tab.key === dimension"
          :tabindex="tab.key === dimension ? 0 : -1"
          @click="dimension = tab.key"
          @keydown="onTabKeydown($event, index)"
        >
          <span class="ds-mtc__label">{{ tab.label }}</span>
          <span class="ds-micro ds-num mt-0.5 text-muted-foreground">{{ tab.countText }}</span>
        </button>

        <TabIndicator
          :active-key="dimension"
          active-selector=".ds-mtc__tab.is-active"
          item-selector=".ds-mtc__tab"
          :inset="16"
        />
      </div>

      <div class="ds-mtc__actions flex-wrap py-2.5">
        <div
          class="inline-flex flex-wrap items-center rounded-full bg-(--md-sys-color-surface-container-low) p-0.5"
          role="group" aria-label="统计指标切换"
        >
          <button
            v-for="opt in ORG_TRENDS_STACK_METRIC_OPTIONS" :key="opt.value"
            type="button" :aria-pressed="metric === opt.value"
            :class="['inline-flex h-7 items-center rounded-full px-3 text-[12px] transition-colors', pillClass(metric === opt.value)]"
            @click="metric = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>

        <div
          class="inline-flex flex-wrap items-center rounded-full bg-(--md-sys-color-surface-container-low) p-0.5"
          role="group" aria-label="纵轴刻度切换"
        >
          <button
            v-for="opt in ORG_TRENDS_SCALE_MODE_OPTIONS" :key="opt.value"
            type="button" :aria-pressed="scaleMode === opt.value"
            :class="['inline-flex h-7 items-center rounded-full px-2.5 text-[12px] transition-colors', pillClass(scaleMode === opt.value)]"
            @click="scaleMode = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

    <div
      role="tabpanel"
      :class="['px-6 pt-4 pb-5 transition-opacity duration-150', isFetching ? 'opacity-75' : '']"
    >
      <OrganizationTrendsStackedPlot
        v-model:hovered-key="hoveredKey"
        :data="activeSeries" :dimension="dimension" :metric="metric" :scale-mode="scaleMode"
      />
      <OrganizationTrendsStackedLegend v-model:hovered-key="hoveredKey" :items="legendItems" />
    </div>
  </section>
</template>
