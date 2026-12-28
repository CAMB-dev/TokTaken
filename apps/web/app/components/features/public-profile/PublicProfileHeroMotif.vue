<script setup lang="ts">
import type { HeroMotifMotionState, HeroMotifVariant } from '~/lib/public-profile-hero-motion'
import { computed } from 'vue'
import { HERO_MOTIF_SHAPE_SPECS, lerp } from '~/lib/public-profile-hero-motion'

export interface PublicProfileHeroMotifItem {
  key: HeroMotifVariant
  icon: string
  statValue: string
  statLabel: string
  title: string
  originOffsetX: number
}

const props = defineProps<{
  item: PublicProfileHeroMotifItem
  motion: HeroMotifMotionState
  clipId: string | null
  active: boolean
  interactive: boolean
  magneticOffsetX: number
}>()

const emit = defineEmits<{
  hoverStart: []
  hoverEnd: []
}>()

const spec = computed(() => HERO_MOTIF_SHAPE_SPECS[props.item.key])

const wrapperStyle = computed(() => {
  const translateX = (1 - props.motion.spread) * props.item.originOffsetX + props.magneticOffsetX
  const liftY = props.active ? -3 : 0
  const scale = props.motion.scale * (props.active ? 1.1 : 1)
  return {
    transform: `translate3d(${translateX.toFixed(2)}px, ${liftY}px, 0) scale(${scale.toFixed(4)})`,
    opacity: props.motion.spread <= 0.02 ? 0 : 1,
  }
})

const shapeStyle = computed(() => {
  const m = props.motion.morph
  const s = spec.value
  const w = lerp(s.blobW, s.finalW, m)
  const h = lerp(s.blobH, s.finalH, m)
  const hoverTwist = props.active ? (props.item.originOffsetX > 0 ? -5 : 5) : 0
  const rotate =
    props.item.key === 'active'
      ? lerp(props.motion.blobAngleDeg, s.finalRotate, m) + hoverTwist
      : s.finalRotate * m + hoverTwist

  return {
    width: `${w.toFixed(1)}px`,
    height: `${h.toFixed(1)}px`,
    borderRadius: m < 0.45 ? s.blobRadius : s.finalRadius,
    transform: rotate !== 0 ? `rotate(${rotate.toFixed(2)}deg)` : undefined,
    clipPath: props.clipId && m < 0.995 ? `url(#${props.clipId})` : undefined,
  }
})

const iconStyle = computed(() => {
  const r = props.motion.iconReveal
  const totalRotate = spec.value.iconCounterRotate + (1 - Math.min(1, r)) * -16
  return {
    opacity: Math.max(0, Math.min(1, r)),
    transform: `rotate(${totalRotate.toFixed(1)}deg) scale(${Math.max(0.2, r).toFixed(3)})`,
  }
})

const warmOverlayOpacity = computed(() =>
  props.item.key === 'reasoning' ? Math.max(0, 1 - props.motion.colorShift) : 0
)
</script>

<template>
  <div
    class="relative hidden size-[52px] shrink-0 items-center justify-center sm:inline-flex"
    :class="active ? 'z-20' : 'z-0'"
  >
    <button
      type="button"
      class="group relative inline-flex size-full items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      :class="interactive ? 'cursor-pointer transition-transform duration-200 ease-out' : 'pointer-events-none'"
      :style="wrapperStyle"
      :aria-label="item.title"
      @mouseenter="emit('hoverStart')"
      @mouseleave="emit('hoverEnd')"
      @focus="emit('hoverStart')"
      @blur="emit('hoverEnd')"
    >
      <span
        class="ds-hero-motif__shape relative inline-flex items-center justify-center overflow-hidden"
        :class="[spec.toneClass, interactive ? 'transition-transform duration-200 ease-out' : '']"
        :style="shapeStyle"
      >
        <span
          v-if="item.key === 'reasoning' && warmOverlayOpacity > 0.01"
          class="ds-hero-motif__warm pointer-events-none absolute inset-0"
          :style="{ opacity: warmOverlayOpacity }"
          aria-hidden="true"
        />
        <span class="relative z-10 inline-flex items-center justify-center" :style="iconStyle">
          <GoogleIcon :name="item.icon" :size="18" :filled="true" />
        </span>
      </span>

      <span
        v-if="interactive"
        role="tooltip"
        :class="[
          'ds-hero-motif__pill pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2 whitespace-nowrap',
          active ? 'is-visible' : '',
        ]"
      >
        <span :class="['size-2 shrink-0 rounded-full', spec.dotClass]" aria-hidden="true" />
        <span class="ds-num font-medium text-foreground">{{ item.statValue }}</span>
        <span v-if="item.statLabel" class="text-muted-foreground">{{ item.statLabel }}</span>
      </span>
    </button>
  </div>
</template>
