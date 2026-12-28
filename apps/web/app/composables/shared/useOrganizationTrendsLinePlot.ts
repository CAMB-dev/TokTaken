import type { OrganizationTrendsWeeklyPoint } from '@toktaken/shared'
import type { Ref } from 'vue'
import type { OrganizationTrendsLineMode } from '~/lib/organization-trends-charts'
import { computed, ref, watch } from 'vue'
import { useAnimatedNumbers } from '~/composables/shared/useAnimatedNumbers'
import {
  buildOrgTrendsLineGeometry,
  buildOrgTrendsLineTooltipRows,
  buildSegmentedCurvePaths,
  formatWeeklyRangeHeading,
  ORG_TRENDS_LINE_PAD as PAD,
} from '~/lib/organization-trends-charts'

export interface UseOrganizationTrendsLinePlotProps {
  points: OrganizationTrendsWeeklyPoint[]
  mode: OrganizationTrendsLineMode
  memberCount?: number
  height: number
}

export function useOrganizationTrendsLinePlot(
  props: UseOrganizationTrendsLinePlotProps,
  width: Ref<number>,
  rootRef: Ref<HTMLElement | null>
) {
  const activeIndex = ref<number | null>(null)

  const chart = computed(() =>
    buildOrgTrendsLineGeometry({
      points: props.points,
      mode: props.mode,
      width: width.value,
      height: props.height,
    })
  )

  const baselineRef = computed(() => chart.value.baseline)

  const primaryXs = computed(() => chart.value.points.map((pt) => pt.x))
  const primaryDefined = computed(() => chart.value.points.map((pt) => pt.value !== null))
  const targetPrimaryYs = computed(() => chart.value.points.map((pt) => pt.y))
  const animatedPrimaryYs = useAnimatedNumbers(targetPrimaryYs, { baseline: baselineRef })

  const secondaryXs = computed(() => chart.value.secondaryPoints.map((pt) => pt.x))
  const secondaryDefined = computed(() =>
    chart.value.secondaryPoints.map((pt) => pt.value !== null)
  )
  const targetSecondaryYs = computed(() => chart.value.secondaryPoints.map((pt) => pt.y))
  const animatedSecondaryYs = useAnimatedNumbers(targetSecondaryYs, { baseline: baselineRef })

  const primaryPaths = computed(() =>
    buildSegmentedCurvePaths(
      primaryXs.value,
      animatedPrimaryYs.value,
      primaryDefined.value,
      chart.value.baseline
    )
  )

  const secondaryPaths = computed(() =>
    buildSegmentedCurvePaths(
      secondaryXs.value,
      animatedSecondaryYs.value,
      secondaryDefined.value,
      chart.value.baseline
    )
  )

  const activePoint = computed(() => {
    if (activeIndex.value === null) return undefined
    const pt = chart.value.points[activeIndex.value]
    if (!pt) return undefined
    return {
      ...pt,
      animatedY: animatedPrimaryYs.value[activeIndex.value] ?? pt.y,
    }
  })

  const activeSecondaryPoint = computed(() => {
    if (activeIndex.value === null) return undefined
    const pt = chart.value.secondaryPoints[activeIndex.value]
    if (!pt) return undefined
    return {
      ...pt,
      animatedY: animatedSecondaryYs.value[activeIndex.value] ?? pt.y,
    }
  })

  const tooltipHeading = computed(() =>
    activePoint.value
      ? formatWeeklyRangeHeading(
          activePoint.value.point.startDate,
          activePoint.value.point.endDate,
          chart.value.referenceEndYear
        )
      : ''
  )

  const tooltipBadge = computed(() =>
    activePoint.value && activePoint.value.index === props.points.length - 1
      ? '近 7 日'
      : undefined
  )

  const tooltipRows = computed(() =>
    activePoint.value
      ? buildOrgTrendsLineTooltipRows(
          activePoint.value.point,
          props.mode,
          props.memberCount ?? 0
        )
      : []
  )

  const tooltipAnchorY = computed(() => {
    if (!activePoint.value) return chart.value.baseline * 0.5
    if (activePoint.value.value !== null) return activePoint.value.animatedY
    return PAD.top + (chart.value.baseline - PAD.top) * 0.45
  })

  watch(
    () => [props.points, props.mode] as const,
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
    primaryPaths,
    secondaryPaths,
    activePoint,
    activeSecondaryPoint,
    tooltipHeading,
    tooltipBadge,
    tooltipRows,
    tooltipAnchorY,
    handlePointerMove,
    step,
  }
}
