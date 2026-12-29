import type { HeroMotionFrame, HeroMotifVariant } from '~/lib/public-profile-hero-motion'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import {
  buildAvatarScallopPath,
  buildMorphingMotifPath,
  computeHeroMotionFrame,
  createRestingHeroFrame,
  HERO_INTRO_DURATION_MS,
  HERO_SHOWCASE_END_MS,
} from '~/lib/public-profile-hero-motion'

const MOTIF_VARIANTS: readonly [HeroMotifVariant, HeroMotifVariant, HeroMotifVariant, HeroMotifVariant] = [
  'tokens',
  'active',
  'reasoning',
  'stack',
]

export function usePublicProfileHeroMotion() {
  const hoveredIndex = ref<number | null>(null)
  const reducedMotion = ref(false)
  const motionFrame = shallowRef<HeroMotionFrame>(createRestingHeroFrame())
  const idleAngleOffset = ref(0)

  let animRafId: number | null = null
  let springRafId: number | null = null
  let lastTickTime = 0
  let animElapsedMs = 0
  let breatheMs = 0
  let dismissingShowcase = false

  const targetIdleAngle = computed(() => {
    if (reducedMotion.value || !motionFrame.value.interactive) return 0
    if (hoveredIndex.value === 0) return -14
    if (hoveredIndex.value === 1) return -7
    if (hoveredIndex.value === 2) return 7
    if (hoveredIndex.value === 3) return 14
    return 0
  })

  const avatarClipActive = computed(() => motionFrame.value.avatarScallop > 0.002)

  const avatarPathD = computed(() =>
    avatarClipActive.value
      ? buildAvatarScallopPath(
          motionFrame.value.avatarScallop,
          -90 + motionFrame.value.avatarAngleDeg + idleAngleOffset.value
        )
      : ''
  )

  const motifPaths = computed<readonly [string, string, string, string]>(() => {
    const motifs = motionFrame.value.motifs
    return MOTIF_VARIANTS.map((variant, index) => {
      const m = motifs[index]!
      if (m.opacity <= 0.001) return ''
      return buildMorphingMotifPath(variant, m.morph, m.blobAngleDeg)
    }) as unknown as readonly [string, string, string, string]
  })

  function magneticOffsetFor(index: number): number {
    if (
      reducedMotion.value ||
      !motionFrame.value.interactive ||
      hoveredIndex.value === null ||
      hoveredIndex.value === index
    ) {
      return 0
    }
    const distance = index - hoveredIndex.value
    return Math.abs(distance) === 1 ? (distance > 0 ? 5 : -5) : 0
  }

  function stopMainAnimation() {
    if (animRafId !== null) {
      window.cancelAnimationFrame(animRafId)
      animRafId = null
    }
  }

  function stepSprings() {
    const angleDiff = targetIdleAngle.value - idleAngleOffset.value
    if (Math.abs(angleDiff) < 0.08) {
      idleAngleOffset.value = targetIdleAngle.value
      springRafId = null
      return
    }
    idleAngleOffset.value += angleDiff * 0.14
    springRafId = window.requestAnimationFrame(stepSprings)
  }

  function kickSprings() {
    if (!import.meta.client || reducedMotion.value) return
    if (springRafId === null) {
      springRafId = window.requestAnimationFrame(stepSprings)
    }
  }

  function playSequence() {
    if (!import.meta.client || reducedMotion.value) {
      motionFrame.value = createRestingHeroFrame()
      return
    }
    stopMainAnimation()
    hoveredIndex.value = null
    dismissingShowcase = false
    idleAngleOffset.value = 0
    animElapsedMs = 0
    breatheMs = 0
    lastTickTime = performance.now()
    motionFrame.value = computeHeroMotionFrame(0, 0)

    const tick = (now: number) => {
      const dt = Math.min(48, Math.max(0, now - lastTickTime))
      lastTickTime = now
      breatheMs += dt

      const currentPhase = motionFrame.value.phase
      const isPausedOnHover =
        !dismissingShowcase && currentPhase === 'showcase' && hoveredIndex.value !== null

      if (!isPausedOnHover) {
        const speed = dismissingShowcase && animElapsedMs < HERO_SHOWCASE_END_MS ? 5.5 : 1
        animElapsedMs += dt * speed
        if (dismissingShowcase && animElapsedMs >= HERO_SHOWCASE_END_MS) {
          dismissingShowcase = false
        }
      }

      const nextFrame = computeHeroMotionFrame(animElapsedMs, breatheMs)
      if (!nextFrame.interactive && hoveredIndex.value !== null) {
        hoveredIndex.value = null
        kickSprings()
      }
      motionFrame.value = nextFrame

      if (nextFrame.resting || animElapsedMs >= HERO_INTRO_DURATION_MS + 32) {
        motionFrame.value = createRestingHeroFrame()
        animRafId = null
        kickSprings()
        return
      }
      animRafId = window.requestAnimationFrame(tick)
    }
    animRafId = window.requestAnimationFrame(tick)
  }

  function onMotifHover(index: number | null) {
    if (!motionFrame.value.interactive) {
      hoveredIndex.value = null
      return
    }
    hoveredIndex.value = index
    kickSprings()
  }

  function handleAvatarClick() {
    if (reducedMotion.value) return
    const phase = motionFrame.value.phase
    if (phase === 'resting') {
      playSequence()
      return
    }
    if (phase === 'showcase') {
      hoveredIndex.value = null
      dismissingShowcase = true
      kickSprings()
    }
  }

  onMounted(() => {
    reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion.value) {
      motionFrame.value = createRestingHeroFrame()
    } else {
      playSequence()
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
    motionFrame,
    avatarClipActive,
    avatarPathD,
    motifPaths,
    magneticOffsetFor,
    onMotifHover,
    handleAvatarClick,
  }
}
