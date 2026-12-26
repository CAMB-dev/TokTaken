import type { OverviewRealtimeMinutePoint } from '@toktaken/shared'
import type { RealtimeBarItem } from '~/lib/overview-charts'
import { easeOutCubic } from '~/lib/chart-motion'

export interface RealtimeBarVisualState {
  bucketStart: string
  /** Target index in current `points`, or `null` while sliding out past the left edge */
  index: number | null
  x: number
  cx: number
  y: number
  height: number
  targetHeight: number
  opacity: number
  exiting: boolean
  point: OverviewRealtimeMinutePoint
}

export interface RealtimeBarKeyframe {
  bucketStart: string
  index: number | null
  fromX: number
  toX: number
  fromHeight: number
  toHeight: number
  fromOpacity: number
  toOpacity: number
  /** Normalized delay [0, 1) before a newly entered bar begins growing from 0 */
  growDelay: number
  exiting: boolean
  point: OverviewRealtimeMinutePoint
}

export interface RealtimeBarTransitionPlan {
  keyframes: RealtimeBarKeyframe[]
  hasSlide: boolean
  hasChanges: boolean
}

const CHANGE_EPSILON = 0.05
const SLIDE_EPSILON = 0.5
const NEW_BAR_GROW_DELAY = 0.18

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/**
 * Builds keyed transition keyframes between previous and target realtime minute bars:
 * - Same time window (value/metric change only): `x` stays fixed; only `height` animates.
 * - New minute bucket(s) added on the right: surviving bars glide left, rolled-off left bars
 *   slide out and fade inside the plot clip region, and newly entered bars slide into place
 *   while growing upward from `0`.
 * - Initial entrance or completely disjoint windows: bars appear at target `x` and grow from `0`.
 */
export function planRealtimeBarTransition(options: {
  prevBars: readonly RealtimeBarVisualState[]
  nextBars: readonly RealtimeBarItem[]
  instant: boolean
}): RealtimeBarTransitionPlan {
  const { prevBars, nextBars, instant } = options

  if (nextBars.length === 0) {
    return { keyframes: [], hasSlide: false, hasChanges: false }
  }

  const prevByBucket = new Map<string, RealtimeBarVisualState>()
  for (const bar of prevBars) {
    prevByBucket.set(bar.bucketStart, bar)
  }

  const survivingShifts: number[] = []
  for (const bar of nextBars) {
    const prev = prevByBucket.get(bar.bucketStart)
    if (prev && !prev.exiting) {
      survivingShifts.push(bar.x - prev.x)
    }
  }

  const isDisjointOrInitial = prevBars.length === 0 || survivingShifts.length === 0
  const shiftX = isDisjointOrInitial ? 0 : computeMedian(survivingShifts)
  const isSliding = !instant && !isDisjointOrInitial && Math.abs(shiftX) > SLIDE_EPSILON

  const keyframes: RealtimeBarKeyframe[] = []
  const nextBucketSet = new Set<string>()
  let hasChanges = false

  for (const bar of nextBars) {
    nextBucketSet.add(bar.bucketStart)
    const prev = !isDisjointOrInitial ? prevByBucket.get(bar.bucketStart) : undefined

    if (prev) {
      const fromX = instant ? bar.x : prev.x
      const fromHeight = instant ? bar.height : prev.height
      const fromOpacity = instant ? 1 : prev.opacity
      if (
        Math.abs(bar.x - fromX) >= CHANGE_EPSILON ||
        Math.abs(bar.height - fromHeight) >= CHANGE_EPSILON ||
        Math.abs(1 - fromOpacity) >= 0.01
      ) {
        hasChanges = true
      }
      keyframes.push({
        bucketStart: bar.bucketStart,
        index: bar.index,
        fromX,
        toX: bar.x,
        fromHeight,
        toHeight: bar.height,
        fromOpacity,
        toOpacity: 1,
        growDelay: 0,
        exiting: false,
        point: bar.point,
      })
    } else {
      const entersWithLeftSlide = isSliding && shiftX < 0
      const fromX = instant ? bar.x : entersWithLeftSlide ? bar.x - shiftX : bar.x
      const fromHeight = instant ? bar.height : 0
      if (
        Math.abs(bar.x - fromX) >= CHANGE_EPSILON ||
        Math.abs(bar.height - fromHeight) >= CHANGE_EPSILON
      ) {
        hasChanges = true
      }
      keyframes.push({
        bucketStart: bar.bucketStart,
        index: bar.index,
        fromX,
        toX: bar.x,
        fromHeight,
        toHeight: bar.height,
        fromOpacity: 1,
        toOpacity: 1,
        growDelay: entersWithLeftSlide ? NEW_BAR_GROW_DELAY : 0,
        exiting: false,
        point: bar.point,
      })
    }
  }

  if (isSliding) {
    for (const prev of prevBars) {
      if (nextBucketSet.has(prev.bucketStart)) continue
      hasChanges = true
      keyframes.push({
        bucketStart: prev.bucketStart,
        index: null,
        fromX: prev.x,
        toX: prev.x + shiftX,
        fromHeight: prev.height,
        toHeight: prev.height,
        fromOpacity: prev.opacity,
        toOpacity: 0,
        growDelay: 0,
        exiting: true,
        point: prev.point,
      })
    }
  }

  return { keyframes, hasSlide: isSliding, hasChanges }
}

export function interpolateRealtimeBarFrame(
  keyframes: readonly RealtimeBarKeyframe[],
  progress: number,
  options: { baseline: number; barWidth: number }
): RealtimeBarVisualState[] {
  const { baseline, barWidth } = options
  const clamped = Math.max(0, Math.min(1, progress))
  const slideEase = easeOutCubic(clamped)

  return keyframes.map((kf) => {
    const heightProgress =
      kf.growDelay > 0 ? Math.max(0, Math.min(1, (clamped - kf.growDelay) / (1 - kf.growDelay))) : clamped
    const heightEase = kf.growDelay > 0 ? easeOutCubic(heightProgress) : slideEase
    const x = kf.fromX + (kf.toX - kf.fromX) * slideEase
    const height = Math.max(0, kf.fromHeight + (kf.toHeight - kf.fromHeight) * heightEase)
    const opacity = Math.max(0, Math.min(1, kf.fromOpacity + (kf.toOpacity - kf.fromOpacity) * slideEase))

    return {
      bucketStart: kf.bucketStart,
      index: kf.index,
      x,
      cx: x + barWidth / 2,
      y: baseline - height,
      height,
      targetHeight: kf.toHeight,
      opacity,
      exiting: kf.exiting,
      point: kf.point,
    }
  })
}

export function settleRealtimeBars(
  bars: readonly RealtimeBarItem[],
  baseline: number
): RealtimeBarVisualState[] {
  return bars.map((bar) => ({
    bucketStart: bar.bucketStart,
    index: bar.index,
    x: bar.x,
    cx: bar.cx,
    y: baseline - bar.height,
    height: bar.height,
    targetHeight: bar.height,
    opacity: 1,
    exiting: false,
    point: bar.point,
  }))
}
