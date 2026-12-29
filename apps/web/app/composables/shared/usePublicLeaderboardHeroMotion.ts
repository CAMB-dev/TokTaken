import type {
  LeaderboardHeroMotionFrame,
  LeaderboardHeroMotionMode,
} from '~/lib/public-leaderboard-hero-motion'
import type { HeroMotifVariant } from '~/lib/public-profile-hero-motion'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import {
  computeLeaderboardHeroFrame,
  createSettledLeaderboardHeroFrame,
  LEADERBOARD_HERO_INTRO_MS,
  LEADERBOARD_HERO_REPLAY_TOTAL_MS,
} from '~/lib/public-leaderboard-hero-motion'
import { buildAvatarScallopPath, buildMorphingMotifPath } from '~/lib/public-profile-hero-motion'

const LEADERBOARD_VARIANTS: readonly [HeroMotifVariant, HeroMotifVariant] = ['tokens', 'reasoning']

export function usePublicLeaderboardHeroMotion() {
  const hoveredIndex = ref<number | null>(null)
  const trophyHovered = ref(false)
  const reducedMotion = ref(false)
  const motionFrame = shallowRef<LeaderboardHeroMotionFrame>(createSettledLeaderboardHeroFrame())
  const idleAngleOffset = ref(0)

  let animRafId: number | null = null
  let springRafId: number | null = null
  let animStartTime = 0
  let animMode: LeaderboardHeroMotionMode = 'intro'

  const targetIdleAngle = computed(() => {
    if (reducedMotion.value || !motionFrame.value.done) return 0
    if (trophyHovered.value) return 18
    if (hoveredIndex.value === 0) return -14
    if (hoveredIndex.value === 1) return 14
    return 0
  })

  const trophyClipActive = computed(() => motionFrame.value.trophyScallop > 0.002)

  const trophyPathD = computed(() =>
    trophyClipActive.value
      ? buildAvatarScallopPath(
          motionFrame.value.trophyScallop,
          -90 + motionFrame.value.trophyAngleDeg + idleAngleOffset.value
        )
      : ''
  )

  const motifPaths = computed<readonly [string, string]>(() => {
    const motifs = motionFrame.value.motifs
    return LEADERBOARD_VARIANTS.map((variant, index) => {
      const m = motifs[index]!
      if (m.opacity <= 0.001) return ''
      return buildMorphingMotifPath(variant, m.morph, m.blobAngleDeg)
    }) as unknown as readonly [string, string]
  })

  const trophyBadgeStyle = computed(() => ({
    transform: `scale(${motionFrame.value.trophyBadgeScale.toFixed(4)})`,
  }))

  const trophyIconStyle = computed(() => ({
    transform: `scale(${motionFrame.value.trophyIconScale.toFixed(4)}) rotate(${motionFrame.value.trophyIconRotateDeg.toFixed(2)}deg)`,
  }))

  function magneticOffsetFor(index: number): number {
    if (
      reducedMotion.value ||
      !motionFrame.value.done ||
      hoveredIndex.value === null ||
      hoveredIndex.value === index
    ) {
      return 0
    }
    return index === 0 ? -5 : 5
  }

  function stopMainAnimation() {
    if (animRafId !== null) {
      window.cancelAnimationFrame(animRafId)
      animRafId = null
    }
  }

  function stepSpring() {
    const diff = targetIdleAngle.value - idleAngleOffset.value
    if (Math.abs(diff) < 0.08) {
      idleAngleOffset.value = targetIdleAngle.value
      springRafId = null
      return
    }
    idleAngleOffset.value += diff * 0.14
    springRafId = window.requestAnimationFrame(stepSpring)
  }

  function kickSpring() {
    if (!import.meta.client || reducedMotion.value) return
    if (springRafId === null) {
      springRafId = window.requestAnimationFrame(stepSpring)
    }
  }

  function playSequence(mode: LeaderboardHeroMotionMode) {
    if (!import.meta.client || reducedMotion.value) {
      motionFrame.value = createSettledLeaderboardHeroFrame()
      return
    }
    stopMainAnimation()
    hoveredIndex.value = null
    idleAngleOffset.value = 0
    animMode = mode
    animStartTime = performance.now()
    motionFrame.value = computeLeaderboardHeroFrame(0, mode)

    const totalMs =
      mode === 'intro' ? LEADERBOARD_HERO_INTRO_MS : LEADERBOARD_HERO_REPLAY_TOTAL_MS

    const tick = (now: number) => {
      const elapsed = now - animStartTime
      const nextFrame = computeLeaderboardHeroFrame(elapsed, animMode)
      motionFrame.value = nextFrame
      if (nextFrame.done || elapsed >= totalMs + 32) {
        motionFrame.value = createSettledLeaderboardHeroFrame()
        animRafId = null
        kickSpring()
        return
      }
      animRafId = window.requestAnimationFrame(tick)
    }
    animRafId = window.requestAnimationFrame(tick)
  }

  function onMotifHover(index: number | null) {
    if (!motionFrame.value.done) {
      hoveredIndex.value = null
      return
    }
    hoveredIndex.value = index
    kickSpring()
  }

  function onTrophyHover(hovered: boolean) {
    trophyHovered.value = hovered
    kickSpring()
  }

  function replay() {
    if (reducedMotion.value) return
    playSequence('replay')
  }

  onMounted(() => {
    reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion.value) {
      motionFrame.value = createSettledLeaderboardHeroFrame()
    } else {
      playSequence('intro')
    }
  })

  onBeforeUnmount(() => {
    stopMainAnimation()
    if (springRafId !== null) {
      window.cancelAnimationFrame(springRafId)
      springRafId = null
    }
  })

  return {
    hoveredIndex,
    reducedMotion,
    motionFrame,
    trophyClipActive,
    trophyPathD,
    motifPaths,
    trophyBadgeStyle,
    trophyIconStyle,
    magneticOffsetFor,
    onMotifHover,
    onTrophyHover,
    replay,
  }
}
