import type { ComputedRef, ShallowRef } from 'vue'
import type { RealtimeBarsGeometry, RealtimeMetric } from '~/lib/overview-charts'
import type { RealtimeBarVisualState } from '~/lib/realtime-bar-motion'
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { prefersReducedMotion } from '~/lib/chart-motion'
import {
  interpolateRealtimeBarFrame,
  planRealtimeBarTransition,
  settleRealtimeBars,
} from '~/lib/realtime-bar-motion'

export interface AnimatedRealtimeBarsInput {
  chart: RealtimeBarsGeometry
  metric: RealtimeMetric
  width: number
}

const HEIGHT_DURATION_MS = 420
const SLIDE_DURATION_MS = 520

function buildDataSignature(input: AnimatedRealtimeBarsInput): string {
  const buckets = input.chart.bars.map((bar) => `${bar.bucketStart}:${bar.value}`).join('|')
  return `${input.metric}#${buckets}`
}

/**
 * Drives keyed (`bucketStart`) smooth transitions for the 30-minute realtime bar chart:
 * - Same buckets with updated values/metric: height-only cubic ease-out transition.
 * - New minute bucket(s): existing bars slide left while new bar(s) slide in and grow from 0.
 * - Container resize with identical data: snaps immediately without sluggish re-animation.
 */
export function useAnimatedRealtimeBars(
  source: ComputedRef<AnimatedRealtimeBarsInput>
): ShallowRef<RealtimeBarVisualState[]> {
  const current = shallowRef<RealtimeBarVisualState[]>([])
  let rafId: number | undefined
  let mounted = false
  let lastWidth = 0
  let lastDataSig = ''

  function stop() {
    if (rafId !== undefined) {
      cancelAnimationFrame(rafId)
      rafId = undefined
    }
  }

  function transition(next: AnimatedRealtimeBarsInput) {
    stop()
    if (next.width <= 0 || next.chart.barsWidth <= 0 || next.chart.bars.length === 0) {
      current.value = []
      lastWidth = 0
      lastDataSig = ''
      return
    }

    const dataSig = buildDataSignature(next)
    const isResizeOnly =
      lastWidth > 0 && Math.abs(next.width - lastWidth) > 0.5 && dataSig === lastDataSig
    const instant =
      !mounted || isResizeOnly || prefersReducedMotion() || typeof requestAnimationFrame !== 'function'

    lastWidth = next.width
    lastDataSig = dataSig

    if (instant) {
      current.value = settleRealtimeBars(next.chart.bars, next.chart.baseline)
      return
    }

    const plan = planRealtimeBarTransition({
      prevBars: current.value,
      nextBars: next.chart.bars,
      instant: false,
    })

    if (!plan.hasChanges) {
      current.value = settleRealtimeBars(next.chart.bars, next.chart.baseline)
      return
    }

    const durationMs = plan.hasSlide ? SLIDE_DURATION_MS : HEIGHT_DURATION_MS
    const frameOpts = { baseline: next.chart.baseline, barWidth: next.chart.barWidth }
    current.value = interpolateRealtimeBarFrame(plan.keyframes, 0, frameOpts)

    let startTime: number | undefined
    const tick = (now: number) => {
      startTime ??= now
      const progress = Math.min(1, (now - startTime) / durationMs)
      if (progress < 1) {
        current.value = interpolateRealtimeBarFrame(plan.keyframes, progress, frameOpts)
        rafId = requestAnimationFrame(tick)
      } else {
        current.value = settleRealtimeBars(next.chart.bars, next.chart.baseline)
        rafId = undefined
      }
    }

    rafId = requestAnimationFrame(tick)
  }

  onMounted(() => {
    mounted = true
    transition(source.value)
  })

  watch(source, (next) => {
    transition(next)
  })

  onBeforeUnmount(stop)

  return current
}
