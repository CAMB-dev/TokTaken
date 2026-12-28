import type { HeroMotionFrame, HeroMotionMode } from '~/lib/public-profile-hero-motion'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import {
  buildAvatarScallopPath,
  buildMotifClipPath,
  computeHeroMotionFrame,
  createSettledHeroFrame,
  HERO_INTRO_DURATION_MS,
  HERO_REPLAY_TOTAL_MS,
} from '~/lib/public-profile-hero-motion'

export function usePublicProfileHeroMotion() {
  const hoveredIndex = ref<number | null>(null)
  const avatarHovered = ref(false)
  const reducedMotion = ref(false)
  const motionFrame = shallowRef<HeroMotionFrame>(createSettledHeroFrame())
  const idleAngleOffset = ref(0)

  let animRafId: number | null = null
  let animStartTime = 0
  let animMode: HeroMotionMode = 'intro'
  let idleRafId: number | null = null

  const targetIdleAngle = computed(() => {
    if (reducedMotion.value || !motionFrame.value.done) return 0
    if (avatarHovered.value) return 18
    if (hoveredIndex.value === 0) return -14
    if (hoveredIndex.value === 1) return -7
    if (hoveredIndex.value === 2) return 7
    if (hoveredIndex.value === 3) return 14
    return 0
  })

  const avatarPathD = computed(() =>
    buildAvatarScallopPath(
      motionFrame.value.avatarScallop,
      -90 + motionFrame.value.avatarAngleDeg + idleAngleOffset.value
    )
  )

  const motifClipPaths = computed(() => ({
    tokens: buildMotifClipPath(
      'tokens',
      motionFrame.value.motifs[0].morph,
      motionFrame.value.motifs[0].blobAngleDeg
    ),
    reasoning: buildMotifClipPath(
      'reasoning',
      motionFrame.value.motifs[2].morph,
      motionFrame.value.motifs[2].blobAngleDeg
    ),
    stack: buildMotifClipPath(
      'stack',
      motionFrame.value.motifs[3].morph,
      motionFrame.value.motifs[3].blobAngleDeg
    ),
  }))

  const ringStyle = computed(() => {
    const hoverAura = motionFrame.value.done && avatarHovered.value && !reducedMotion.value ? 0.5 : 0
    const opacity = Math.max(motionFrame.value.ringOpacity, hoverAura)
    const scale = motionFrame.value.done && avatarHovered.value ? 1.03 : motionFrame.value.ringScale
    return {
      opacity: opacity.toFixed(3),
      transform: `scale(${scale.toFixed(3)})`,
    }
  })

  function magneticOffsetFor(index: number): number {
    if (reducedMotion.value || hoveredIndex.value === null || hoveredIndex.value === index) return 0
    const distance = index - hoveredIndex.value
    return Math.abs(distance) === 1 ? (distance > 0 ? 4 : -4) : 0
  }

  function stopMainAnimation() {
    if (animRafId !== null) {
      window.cancelAnimationFrame(animRafId)
      animRafId = null
    }
  }

  function stepIdleAngle() {
    const diff = targetIdleAngle.value - idleAngleOffset.value
    if (Math.abs(diff) < 0.08) {
      idleAngleOffset.value = targetIdleAngle.value
      idleRafId = null
      return
    }
    idleAngleOffset.value += diff * 0.14
    idleRafId = window.requestAnimationFrame(stepIdleAngle)
  }

  function kickIdleAngle() {
    if (!import.meta.client || reducedMotion.value) return
    if (idleRafId === null) {
      idleRafId = window.requestAnimationFrame(stepIdleAngle)
    }
  }

  function playSequence(mode: HeroMotionMode) {
    if (!import.meta.client || reducedMotion.value) {
      motionFrame.value = createSettledHeroFrame()
      return
    }
    stopMainAnimation()
    hoveredIndex.value = null
    idleAngleOffset.value = 0
    animMode = mode
    animStartTime = performance.now()
    motionFrame.value = computeHeroMotionFrame(0, mode)

    const totalMs = mode === 'intro' ? HERO_INTRO_DURATION_MS : HERO_REPLAY_TOTAL_MS
    const tick = (now: number) => {
      const elapsed = now - animStartTime
      const nextFrame = computeHeroMotionFrame(elapsed, animMode)
      motionFrame.value = nextFrame
      if (nextFrame.done || elapsed >= totalMs + 32) {
        motionFrame.value = createSettledHeroFrame()
        animRafId = null
        kickIdleAngle()
        return
      }
      animRafId = window.requestAnimationFrame(tick)
    }
    animRafId = window.requestAnimationFrame(tick)
  }

  function onMotifHover(index: number | null) {
    hoveredIndex.value = index
    kickIdleAngle()
  }

  function onAvatarHover(hovered: boolean) {
    avatarHovered.value = hovered
    kickIdleAngle()
  }

  function replay() {
    if (reducedMotion.value) return
    playSequence('replay')
  }

  onMounted(() => {
    reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reducedMotion.value) {
      playSequence('intro')
    }
  })

  onBeforeUnmount(() => {
    stopMainAnimation()
    if (idleRafId !== null) {
      window.cancelAnimationFrame(idleRafId)
      idleRafId = null
    }
  })

  return {
    hoveredIndex,
    motionFrame,
    avatarPathD,
    motifClipPaths,
    ringStyle,
    magneticOffsetFor,
    onMotifHover,
    onAvatarHover,
    replay,
  }
}
