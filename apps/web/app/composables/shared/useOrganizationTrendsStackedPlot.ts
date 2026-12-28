import type {
  OrganizationTrendsStackDimension,
  OrganizationTrendsStackedSeries,
  OrganizationTrendsStackMetric,
} from '@toktaken/shared'
import type { Ref } from 'vue'
import type {
  OrganizationTrendsScaleMode,
  OrgTrendsBarColumn,
  OrgTrendsBarSegmentRect,
} from '~/lib/organization-trends-charts'
import { computed, ref, watch } from 'vue'
import { useAnimatedNumbers } from '~/composables/shared/useAnimatedNumbers'
import {
  buildOrgTrendsStackedGeometry,
  buildOrgTrendsStackedTooltipRows,
  formatTrendsStackMetricValue,
  formatWeeklyRangeHeading,
  ORG_TRENDS_STACK_PLOT_HEIGHT as HEIGHT,
} from '~/lib/organization-trends-charts'

export interface UseOrganizationTrendsStackedPlotProps {
  data: OrganizationTrendsStackedSeries
  dimension: OrganizationTrendsStackDimension
  metric: OrganizationTrendsStackMetric
  scaleMode: OrganizationTrendsScaleMode
}

export function useOrganizationTrendsStackedPlot(
  props: UseOrganizationTrendsStackedPlotProps,
  width: Ref<number>,
  rootRef: Ref<HTMLElement | null>,
  hoveredKey: Ref<string | null>
) {
  const activeColumnIndex = ref<number | null>(null)

  const chart = computed(() =>
    buildOrgTrendsStackedGeometry({
      data: props.data,
      dimension: props.dimension,
      metric: props.metric,
      scaleMode: props.scaleMode,
      width: width.value,
      height: HEIGHT,
    })
  )

  const zeroBaseline = computed(() => 0)
  const targetHeights = computed(() => chart.value.columns.map((col) => col.totalHeight))
  const animatedHeights = useAnimatedNumbers(targetHeights, { baseline: zeroBaseline })

  function resolveSegmentRect(
    col: OrgTrendsBarColumn,
    seg: OrgTrendsBarSegmentRect
  ): { y: number; height: number } {
    if (col.totalHeight <= 0) return { y: chart.value.baseline, height: 0 }
    const animTotal = animatedHeights.value[col.index] ?? col.totalHeight
    const ratio = animTotal / col.totalHeight
    return {
      y: chart.value.baseline - (chart.value.baseline - seg.y) * ratio,
      height: seg.height * ratio,
    }
  }

  const activeColumn = computed(() =>
    activeColumnIndex.value !== null ? (chart.value.columns[activeColumnIndex.value] ?? null) : null
  )

  const tooltipHeading = computed(() =>
    activeColumn.value
      ? formatWeeklyRangeHeading(
          activeColumn.value.startDate,
          activeColumn.value.endDate,
          chart.value.referenceEndYear
        )
      : ''
  )

  const tooltipTotalText = computed(() =>
    activeColumn.value
      ? formatTrendsStackMetricValue(activeColumn.value.totalValue, props.metric)
      : ''
  )

  const tooltipRows = computed(() =>
    activeColumn.value ? buildOrgTrendsStackedTooltipRows(activeColumn.value, props.metric) : []
  )

  watch(
    () => [props.dimension, props.metric, props.scaleMode, props.data.points.length] as const,
    () => {
      activeColumnIndex.value = null
    }
  )

  function segmentOpacity(columnIndex: number, segKey: string): number {
    if (hoveredKey.value) return hoveredKey.value === segKey ? 1 : 0.2
    if (activeColumnIndex.value !== null) return activeColumnIndex.value === columnIndex ? 1 : 0.58
    return 1
  }

  function handlePointerMove(event: PointerEvent) {
    if (!chart.value.columns.length || chart.value.slotWidth <= 0) return
    const left = rootRef.value?.getBoundingClientRect().left ?? 0
    const idx = Math.floor((event.clientX - left - chart.value.plotLeft) / chart.value.slotWidth)
    activeColumnIndex.value = idx >= 0 && idx < chart.value.columns.length ? idx : null
  }

  function stepColumn(delta: number) {
    const len = chart.value.columns.length
    if (!len) return
    const from = activeColumnIndex.value ?? (delta > 0 ? -1 : len)
    activeColumnIndex.value = Math.max(0, Math.min(len - 1, from + delta))
  }

  return {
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
  }
}
