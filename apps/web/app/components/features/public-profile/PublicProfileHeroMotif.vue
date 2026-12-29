<script setup lang="ts">
import type { HeroMotifMotionState, HeroMotifVariant } from '~/lib/public-profile-hero-motion'
import { computed, useId } from 'vue'
import { HERO_MOTIF_META_SPECS } from '~/lib/public-profile-hero-motion'

export interface PublicProfileHeroMotifItem {
  key: HeroMotifVariant
  icon: string
  statValue: string
  statLabel: string
  title: string
  slotClass: string
  hoverTwistDeg: number
}

const props = defineProps<{
  item: PublicProfileHeroMotifItem
  motion: HeroMotifMotionState
  pathD: string
  active: boolean
  interactive: boolean
  magneticOffsetX: number
  ambientFloat?: 'left' | 'right' | null
}>()

const emit = defineEmits<{
  hoverStart: []
  hoverEnd: []
}>()

const uid = useId()
const gradId = `hero-motif-grad-${uid}`
const warmGradId = `hero-motif-warm-${uid}`

const meta = computed(() => HERO_MOTIF_META_SPECS[props.item.key])

const wrapperStyle = computed(() => ({
  '--hero-spread': props.motion.spread.toFixed(4),
  '--hero-y': `${props.motion.floatY.toFixed(2)}px`,
  '--hero-scale': props.motion.scale.toFixed(4),
  opacity: props.motion.opacity.toFixed(3),
}))

const interactiveOffsetStyle = computed(() => {
  const liftY = props.active ? -4 : 0
  const hoverScale = props.active ? 1.1 : 1
  return {
    transform: `translate3d(${props.magneticOffsetX}px, ${liftY}px, 0) scale(${hoverScale})`,
  }
})

const shapeWrapStyle = computed(() => {
  if (!props.active) return undefined
  return { transform: `rotate(${props.item.hoverTwistDeg}deg)` }
})

const iconStyle = computed(() => {
  const r = props.motion.iconReveal
  const twist = (1 - Math.min(1, r)) * -18
  const scale = Math.max(0.2, r)
  return {
    opacity: Math.max(0, Math.min(1, r)).toFixed(3),
    transform: `translateY(${meta.value.iconOffsetY}px) rotate(${twist.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
  }
})

const warmOverlayOpacity = computed(() =>
  meta.value.warmGradientStops ? Math.max(0, 1 - props.motion.colorShift) : 0
)
</script>

<template>
  <div
    class="ds-hero-motif absolute top-1/2 left-1/2 -mt-[32px] -ml-[32px] size-[64px]"
    :class="[item.slotClass, active ? 'z-20' : 'z-0']"
    :style="wrapperStyle"
  >
    <button
      type="button"
      class="ds-hero-motif__btn group relative inline-flex size-full items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      :class="interactive ? 'cursor-pointer' : 'pointer-events-none'"
      :style="interactiveOffsetStyle"
      :tabindex="interactive ? 0 : -1"
      :aria-hidden="!interactive"
      :aria-label="item.title"
      @mouseenter="emit('hoverStart')"
      @mouseleave="emit('hoverEnd')"
      @focus="emit('hoverStart')"
      @blur="emit('hoverEnd')"
    >
      <span
        class="relative inline-flex size-[64px] items-center justify-center transition-transform duration-200 ease-out"
        :class="
          !active && ambientFloat === 'left'
            ? 'ds-hero-float--left'
            : !active && ambientFloat === 'right'
              ? 'ds-hero-float--right'
              : ''
        "
        :style="shapeWrapStyle"
      >
        <svg
          v-if="pathD"
          viewBox="0 0 64 64"
          class="pointer-events-none size-[64px] overflow-visible"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient :id="gradId" x1="12%" y1="10%" x2="88%" y2="90%">
              <stop offset="0%" :style="{ stopColor: meta.gradientStops[0] }" />
              <stop offset="100%" :style="{ stopColor: meta.gradientStops[1] }" />
            </linearGradient>
            <linearGradient
              v-if="meta.warmGradientStops"
              :id="warmGradId"
              x1="12%"
              y1="10%"
              x2="88%"
              y2="90%"
            >
              <stop offset="0%" :style="{ stopColor: meta.warmGradientStops[0] }" />
              <stop offset="100%" :style="{ stopColor: meta.warmGradientStops[1] }" />
            </linearGradient>
          </defs>
          <path :d="pathD" :fill="`url(#${gradId})`" />
          <path
            v-if="meta.warmGradientStops && warmOverlayOpacity > 0.01"
            :d="pathD"
            :fill="`url(#${warmGradId})`"
            :opacity="warmOverlayOpacity.toFixed(3)"
          />
        </svg>

        <span
          class="pointer-events-none absolute inset-0 inline-flex items-center justify-center text-(--md-sys-color-on-primary)"
          :style="iconStyle"
        >
          <GoogleIcon :name="item.icon" :size="20" :filled="true" />
        </span>
      </span>

      <span
        v-if="interactive && item.statValue"
        role="tooltip"
        :class="[
          'ds-hero-motif__pill pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2 whitespace-nowrap',
          active ? 'is-visible' : '',
        ]"
      >
        <span :class="['size-2 shrink-0 rounded-full', meta.dotClass]" aria-hidden="true" />
        <span class="ds-num font-medium text-foreground">{{ item.statValue }}</span>
        <span v-if="item.statLabel" class="text-muted-foreground">{{ item.statLabel }}</span>
      </span>
    </button>
  </div>
</template>
