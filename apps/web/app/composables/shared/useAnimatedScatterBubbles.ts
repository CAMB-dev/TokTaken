import type { ComputedRef } from 'vue'
import type { ScatterBubbleItem } from '~/lib/models-tools-scatter'
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { easeOutCubic, prefersReducedMotion } from '~/lib/chart-motion'

export interface AnimatedScatterBubble extends ScatterBubbleItem {
  opacity: number
}

interface BubbleCoords {
  cx: number
  cy: number
  r: number
  opacity: number
}

const TRANSITION_MS = 380

/**
 * Smoothly interpolates (Harness × Model) scatter bubbles when axes, presets,
 * bubble size metric, scale mode, or underlying data change, while snapping
 * immediately on viewport resize or reduced-motion environments.
 */
export function useAnimatedScatterBubbles(
  targetBubbles: ComputedRef<readonly ScatterBubbleItem[]>,
  sizeKey: ComputedRef<string>
) {
  const rendered = shallowRef<AnimatedScatterBubble[]>([])
  let prevMap = new Map<string, BubbleCoords>()
  let lastSizeKey = ''
  let rafId = 0

  function stopAnimation() {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  function snapshot(items: readonly AnimatedScatterBubble[]) {
    const next = new Map<string, BubbleCoords>()
    for (const item of items) {
      next.set(item.key, {
        cx: item.cx,
        cy: item.cy,
        r: item.r,
        opacity: item.opacity,
      })
    }
    prevMap = next
  }

  function applyImmediate(targets: readonly ScatterBubbleItem[]) {
    stopAnimation()
    const next = targets.map((item) => ({ ...item, opacity: 1 }))
    rendered.value = next
    snapshot(next)
  }

  watch(
    [targetBubbles, sizeKey],
    ([targets, nextSizeKey]) => {
      const isResizeOnly = lastSizeKey !== '' && lastSizeKey !== nextSizeKey
      lastSizeKey = nextSizeKey

      if (targets.length === 0 || prefersReducedMotion() || isResizeOnly) {
        applyImmediate(targets)
        return
      }

      const startCoords = new Map<string, BubbleCoords>()
      for (const item of targets) {
        const prev = prevMap.get(item.key)
        if (prev) {
          startCoords.set(item.key, prev)
        } else {
          startCoords.set(item.key, {
            cx: item.cx,
            cy: item.cy,
            r: 0,
            opacity: 0,
          })
        }
      }

      stopAnimation()
      const startTime = performance.now()

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / TRANSITION_MS)
        const eased = easeOutCubic(progress)

        const frame: AnimatedScatterBubble[] = targets.map((item) => {
          const from = startCoords.get(item.key)!
          return {
            ...item,
            cx: from.cx + (item.cx - from.cx) * eased,
            cy: from.cy + (item.cy - from.cy) * eased,
            r: from.r + (item.r - from.r) * eased,
            opacity: from.opacity + (1 - from.opacity) * eased,
          }
        })

        rendered.value = frame
        snapshot(frame)

        if (progress < 1) {
          rafId = requestAnimationFrame(step)
        } else {
          rafId = 0
        }
      }

      rafId = requestAnimationFrame(step)
    },
    { immediate: true }
  )

  onBeforeUnmount(stopAnimation)

  return {
    animatedBubbles: rendered,
  }
}
