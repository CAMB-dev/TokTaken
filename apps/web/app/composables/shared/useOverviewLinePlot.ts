import type { OverviewTrendPoint, OverviewTrendRange } from '@toktaken/shared'
import type { OverviewTrendMetric } from '~/lib/overview-charts'
import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import { useAnimatedNumbers } from '~/composables/shared/useAnimatedNumbers'
import { buildAreaFillPath, buildStraightPolylinePath } from '~/lib/chart-motion'
import {
  buildTrendPolylineGeometry,
  buildTrendTooltipRows,
  formatTrendTooltipHeading,
  TREND_PLOT_PAD as PAD,
} from '~/lib/overview-charts'
import { formatLocalTimeHHmm } from '~/lib/telemetry-format'

export interface UseOverviewLinePlotProps {
  points: OverviewTrendPoint[]
  previousPoints: OverviewTrendPoint[]
  bucket: '1h' | '1d'
  range: OverviewTrendRange
  generatedAt: string
  metric: OverviewTrendMetric
  height: number
}

export function useOverviewLinePlot(
  props: UseOverviewLinePlotProps,
  width: Ref<number>,
  rootRef: Ref<HTMLElement | null>
) {
  const activeIndex = ref<number | null>(null)

  const chart = computed(() =>
    buildTrendPolylineGeometry({
      points: props.points,
      previousPoints: props.previousPoints,
      bucket: props.bucket,
      metric: props.metric,
      width: width.value,
      height: props.height,
    })
  )

  const baselineRef = computed(() => chart.value.baseline)
  const currentXs = computed(() => chart.value.points.map((pt) => pt.x))
  const targetCurrentYs = computed(() => chart.value.points.map((pt) => pt.y))
  const animatedCurrentYs = useAnimatedNumbers(targetCurrentYs, { baseline: baselineRef })

  const previousXs = computed(() => chart.value.previousPoints.map((pt) => pt.x))
  const targetPreviousYs = computed(() => chart.value.previousPoints.map((pt) => pt.y))
  const animatedPreviousYs = useAnimatedNumbers(targetPreviousYs, { baseline: baselineRef })

  const linePath = computed(() =>
    buildStraightPolylinePath(currentXs.value, animatedCurrentYs.value)
  )
  const areaPath = computed(() =>
    buildAreaFillPath(linePath.value, currentXs.value, chart.value.baseline)
  )
  const previousLinePath = computed(() =>
    buildStraightPolylinePath(previousXs.value, animatedPreviousYs.value)
  )

  const showPassiveDots = computed(() => props.points.length <= 14)

  const activePoint = computed(() => {
    if (activeIndex.value === null) return undefined
    const pt = chart.value.points[activeIndex.value]
    if (!pt) return undefined
    return { ...pt, y: animatedCurrentYs.value[activeIndex.value] ?? pt.y }
  })

  const activePreviousPoint = computed(() => {
    if (activeIndex.value === null) return undefined
    const pt = chart.value.previousPoints[activeIndex.value]
    if (!pt) return undefined
    return { ...pt, y: animatedPreviousYs.value[activeIndex.value] ?? pt.y }
  })

  const tooltipHeading = computed(() =>
    activePoint.value ? formatTrendTooltipHeading(activePoint.value.point.label, props.bucket) : ''
  )

  const cutoffTime = computed(() => formatLocalTimeHHmm(props.generatedAt))

  const endsToday = computed(
    () =>
      props.bucket === '1d' &&
      props.range !== 'last_week' &&
      props.range !== 'last_month' &&
      props.range !== 'last_quarter'
  )

  const tooltipBadge = computed(() => {
    if (!activePoint.value || activePoint.value.index !== props.points.length - 1) {
      return undefined
    }
    if (!endsToday.value && props.range !== 'today') {
      return undefined
    }
    return cutoffTime.value ? `今天 截至 ${cutoffTime.value}` : '今天'
  })

  const tooltipRows = computed(() =>
    activePoint.value
      ? buildTrendTooltipRows(
          activePoint.value.point,
          activePreviousPoint.value?.point,
          props.bucket,
          props.metric
        )
      : []
  )

  watch(
    () => [props.points, props.metric] as const,
    () => {
      activeIndex.value = null
    }
  )

  function handlePointerMove(event: PointerEvent) {
    if (!props.points.length) return
    const left = rootRef.value?.getBoundingClientRect().left ?? 0
    const x = event.clientX - left
    if (x < PAD.left - 8 || x > width.value - PAD.right + 8) {
      activeIndex.value = null
      return
    }
    if (props.points.length === 1) {
      activeIndex.value = 0
      return
    }
    const ratio = (x - chart.value.startX) / Math.max(chart.value.spanX, 1)
    activeIndex.value = Math.max(
      0,
      Math.min(props.points.length - 1, Math.round(ratio * (props.points.length - 1)))
    )
  }

  function step(delta: number) {
    if (!props.points.length) return
    const last = props.points.length - 1
    const from = activeIndex.value ?? (delta > 0 ? -1 : last + 1)
    activeIndex.value = Math.max(0, Math.min(last, from + delta))
  }

  return {
    activeIndex,
    chart,
    animatedCurrentYs,
    animatedPreviousYs,
    linePath,
    areaPath,
    previousLinePath,
    showPassiveDots,
    activePoint,
    activePreviousPoint,
    tooltipHeading,
    tooltipBadge,
    tooltipRows,
    handlePointerMove,
    step,
  }
}
