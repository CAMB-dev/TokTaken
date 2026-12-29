<script setup lang="ts">
import type { HeatmapDayInput, OverviewHeatmapCell } from '~/lib/overview-heatmap'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef, watch } from 'vue'
import {
  buildHeatmapMatrix,
  buildHeatmapTooltipRows,
  HEATMAP_LEGEND_LEVELS,
  HEATMAP_WEEKDAY_LABELS,
  resolveHeatmapNextDayIndex,
} from '~/lib/overview-heatmap'

const props = withDefaults(
  defineProps<{
    days: HeatmapDayInput[]
    showCost?: boolean
  }>(),
  {
    showCost: true,
  }
)

const containerRef = useTemplateRef<HTMLElement>('container')
const { width: containerWidth, height: containerHeight } = useElementSize(containerRef)

const matrix = computed(() => buildHeatmapMatrix(props.days, { showCost: props.showCost }))
const gridTemplateStyle = computed(() => ({
  gridTemplateColumns: `22px repeat(${matrix.value.columnCount}, minmax(11px, 1fr))`,
}))

const focusedIndex = ref(0)
watch(
  () => matrix.value.cellsByIndex.length,
  (len) => {
    focusedIndex.value = Math.max(0, len - 1)
  },
  { immediate: true }
)

const activeTooltip = ref<{ cell: OverviewHeatmapCell; anchorX: number; anchorY: number } | null>(
  null
)
const tooltipRows = computed(() =>
  activeTooltip.value
    ? buildHeatmapTooltipRows(activeTooltip.value.cell, { showCost: props.showCost })
    : []
)

function showCellTooltip(cell: OverviewHeatmapCell, event: Event) {
  const el = event.currentTarget as HTMLElement | null
  const container = containerRef.value
  if (!el || !container) return
  const cellRect = el.getBoundingClientRect()
  const boxRect = container.getBoundingClientRect()
  focusedIndex.value = cell.index
  activeTooltip.value = {
    cell,
    anchorX: cellRect.left - boxRect.left + cellRect.width / 2,
    anchorY: cellRect.top - boxRect.top + cellRect.height / 2,
  }
}

function onCellKeydown(cell: OverviewHeatmapCell, event: KeyboardEvent) {
  if (event.key === 'Escape') {
    activeTooltip.value = null
    return
  }
  const nextIndex = resolveHeatmapNextDayIndex(
    cell.index,
    event.key,
    matrix.value.cellsByIndex.length - 1
  )
  if (nextIndex === null || nextIndex === cell.index) return
  event.preventDefault()
  focusedIndex.value = nextIndex
  containerRef.value?.querySelector<HTMLButtonElement>(`button[data-day-index="${nextIndex}"]`)?.focus()
}

function monthColumnStyle(col: number) {
  const span = Math.max(1, Math.min(3, matrix.value.columnCount - col))
  return { gridRow: '1', gridColumn: `${col + 2} / span ${span}` }
}
</script>

<template>
  <div ref="container" class="relative mt-4" @mouseleave="activeTooltip = null">
    <div class="-mx-1.5 overflow-x-auto">
      <div class="min-w-[720px] select-none px-1.5 py-1">
        <div
          class="mb-1.5 grid items-end gap-x-[3px] @min-[1600px]/page:gap-x-[4px]"
          :style="gridTemplateStyle"
          aria-hidden="true"
        >
          <span
            v-for="month in matrix.monthLabels"
            :key="month.key"
            class="ds-micro overflow-visible whitespace-nowrap text-muted-foreground"
            :style="monthColumnStyle(month.col)"
          >
            {{ month.label }}
          </span>
        </div>

        <div
          class="grid gap-[3px] @min-[1600px]/page:gap-[4px]"
          :style="gridTemplateStyle"
          role="group"
          aria-label="过去一年每日用量热力图"
        >
          <template v-for="(row, rowIndex) in matrix.rows" :key="rowIndex">
            <span class="ds-micro flex items-center text-muted-foreground" aria-hidden="true">
              {{ HEATMAP_WEEKDAY_LABELS[rowIndex] }}
            </span>
            <template v-for="(cell, colIndex) in row" :key="`${rowIndex}-${colIndex}`">
              <button
                v-if="cell"
                type="button"
                class="ds-heatmap-cell"
                :data-level="cell.level"
                :data-day-index="cell.index"
                :tabindex="cell.index === focusedIndex ? 0 : -1"
                :aria-label="cell.ariaLabel"
                @mouseenter="showCellTooltip(cell, $event)"
                @focus="showCellTooltip(cell, $event)"
                @blur="activeTooltip = null"
                @keydown="onCellKeydown(cell, $event)"
              />
              <span v-else aria-hidden="true" />
            </template>
          </template>
        </div>
      </div>
    </div>

    <div class="mt-3 flex items-center justify-end gap-1.5" aria-hidden="true">
      <span class="ds-micro text-muted-foreground">少</span>
      <span
        v-for="level in HEATMAP_LEGEND_LEVELS"
        :key="level"
        class="ds-heatmap-swatch"
        :data-level="level"
      />
      <span class="ds-micro text-muted-foreground">多</span>
    </div>

    <OverviewChartTooltip
      v-if="activeTooltip"
      :heading="`${activeTooltip.cell.date} ${activeTooltip.cell.weekdayName}`"
      :badge="activeTooltip.cell.isToday ? '今天' : undefined"
      :rows="tooltipRows"
      :anchor-x="activeTooltip.anchorX"
      :anchor-y="activeTooltip.anchorY"
      :container-width="containerWidth"
      :container-height="containerHeight"
    />
  </div>
</template>
