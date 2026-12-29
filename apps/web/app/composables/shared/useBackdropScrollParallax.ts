import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Drives a single CSS custom property (`--backdrop-scroll`) on the backdrop root
 * with frame-rate-independent exponential smoothing as the page scrolls.
 *
 * Updates a single DOM attribute per active animation frame (zero Vue reactivity
 * overhead) and stops rAF completely when scroll settles or reduced motion is on.
 */
export function useBackdropScrollParallax(targetRef: Ref<HTMLElement | null>) {
  if (!import.meta.client) return

  let rafId: number | null = null
  let currentScroll = 0
  let targetScroll = 0
  let lastTimestamp = 0
  let reducedMotion = false
  let mediaQuery: MediaQueryList | null = null

  function getMaxScrollPx(): number {
    return Math.max(window.innerHeight * 1.6, 1400)
  }

  function readClampedScroll(): number {
    const raw = window.scrollY || document.documentElement.scrollTop || 0
    return Math.min(Math.max(0, raw), getMaxScrollPx())
  }

  function writeCssVar(value: number) {
    const el = targetRef.value
    if (!el) return
    el.style.setProperty('--backdrop-scroll', value.toFixed(2))
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId)
      rafId = null
    }
    lastTimestamp = 0
  }

  function tick(now: number) {
    if (reducedMotion) {
      stopLoop()
      return
    }

    const dt = lastTimestamp > 0 ? Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000)) : 0.016
    lastTimestamp = now

    const alpha = 1 - Math.exp(-8.5 * dt)
    currentScroll += (targetScroll - currentScroll) * alpha

    if (Math.abs(targetScroll - currentScroll) < 0.12) {
      currentScroll = targetScroll
      writeCssVar(currentScroll)
      stopLoop()
      return
    }

    writeCssVar(currentScroll)
    rafId = window.requestAnimationFrame(tick)
  }

  function handleScroll() {
    if (reducedMotion) return
    targetScroll = readClampedScroll()
    if (rafId === null) {
      lastTimestamp = 0
      rafId = window.requestAnimationFrame(tick)
    }
  }

  function handleReducedMotionChange(event: MediaQueryListEvent) {
    reducedMotion = event.matches
    if (reducedMotion) {
      stopLoop()
      currentScroll = 0
      targetScroll = 0
      writeCssVar(0)
    } else {
      currentScroll = readClampedScroll()
      targetScroll = currentScroll
      writeCssVar(currentScroll)
    }
  }

  onMounted(() => {
    mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion = mediaQuery.matches

    if (reducedMotion) {
      writeCssVar(0)
    } else {
      currentScroll = readClampedScroll()
      targetScroll = currentScroll
      writeCssVar(currentScroll)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll, { passive: true })
    mediaQuery.addEventListener('change', handleReducedMotionChange)
  })

  onBeforeUnmount(() => {
    stopLoop()
    window.removeEventListener('scroll', handleScroll)
    window.removeEventListener('resize', handleScroll)
    mediaQuery?.removeEventListener('change', handleReducedMotionChange)
  })
}
