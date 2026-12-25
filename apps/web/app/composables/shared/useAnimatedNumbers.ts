import type { ComputedRef, ShallowRef } from 'vue'
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import {
  easeOutCubic,
  prefersReducedMotion,
  resampleNumericSeries,
} from '~/lib/chart-motion'

export interface UseAnimatedNumbersOptions {
  /** 动画时长（毫秒），默认 440ms。 */
  durationMs?: number
  /** 首次入场时的起始基线值（如折线图的 baseline Y 或柱状图的 0）。 */
  baseline: ComputedRef<number>
}

/**
 * 对一组图表数值（Y 坐标或柱体高度）执行平滑的 cubic ease-out 帧插值，
 * 支持 Tab 切换、周期切换（自动重采样不同长度序列）及 prefers-reduced-motion 降级。
 */
export function useAnimatedNumbers(
  target: ComputedRef<readonly number[]>,
  options: UseAnimatedNumbersOptions
): ShallowRef<number[]> {
  const durationMs = options.durationMs ?? 440
  const current = shallowRef<number[]>([])
  let rafId: number | undefined
  let mounted = false

  function stop() {
    if (rafId !== undefined) {
      cancelAnimationFrame(rafId)
      rafId = undefined
    }
  }

  function animateTo(next: readonly number[]) {
    stop()
    if (!next.length) {
      current.value = []
      return
    }
    if (!mounted || prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      current.value = [...next]
      return
    }

    const from = resampleNumericSeries(current.value, next.length, options.baseline.value)
    const unchanged =
      from.length === next.length &&
      from.every((value, idx) => Math.abs(value - next[idx]!) < 0.05)
    if (unchanged) {
      current.value = [...next]
      return
    }

    current.value = from
    let startTime: number | undefined

    const tick = (now: number) => {
      startTime ??= now
      const progress = Math.min(1, (now - startTime) / durationMs)
      const eased = easeOutCubic(progress)
      const frame = new Array<number>(next.length)
      for (let i = 0; i < next.length; i += 1) {
        const a = from[i]!
        const b = next[i]!
        frame[i] = a + (b - a) * eased
      }
      current.value = frame
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        rafId = undefined
      }
    }

    rafId = requestAnimationFrame(tick)
  }

  onMounted(() => {
    mounted = true
    animateTo(target.value)
  })

  watch(target, (next) => {
    animateTo(next)
  })

  onBeforeUnmount(stop)

  return current
}
