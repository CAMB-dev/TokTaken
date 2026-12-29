<script setup lang="ts">
import type { PublicHeroBackdropShapeKind, PublicHeroBackdropTone } from '~/lib/public-hero-backdrop'
import { computed, useId } from 'vue'

const props = defineProps<{
  shape: PublicHeroBackdropShapeKind
  tone: PublicHeroBackdropTone
  width: number
  height: number
}>()

const uid = useId()
const gradId = `hero-bg-grad-${uid}`

const TONE_STOPS: Record<PublicHeroBackdropTone, readonly [string, string]> = {
  blue: ['var(--ds-series-1-mid)', 'var(--md-sys-color-primary)'],
  green: ['var(--ds-tone-green)', 'var(--ds-series-6)'],
  yellow: ['var(--ds-tone-yellow)', 'var(--ds-series-4)'],
  purple: ['var(--ds-tone-purple)', 'var(--ds-series-7)'],
  coral: ['var(--ds-series-5)', 'var(--ds-series-8)'],
  neutral: ['var(--md-sys-color-outline-variant)', 'var(--md-sys-color-surface-container-highest)'],
}

const stops = computed(() => TONE_STOPS[props.tone])
const fillUrl = computed(() => `url(#${gradId})`)

const triangleGeometry = computed(() => {
  const cx = props.width * 0.5
  const cy = props.height * 0.5
  const radius = Math.min(props.width, props.height) * 0.36
  const strokeWidth = Math.min(props.width, props.height) * 0.16
  const dx = radius * 0.8660254
  const dy = radius * 0.5
  const topX = cx.toFixed(2)
  const topY = (cy - radius).toFixed(2)
  const rightX = (cx + dx).toFixed(2)
  const leftX = (cx - dx).toFixed(2)
  const bottomY = (cy + dy).toFixed(2)
  return {
    d: `M${topX} ${topY} L${rightX} ${bottomY} L${leftX} ${bottomY} Z`,
    strokeWidth: strokeWidth.toFixed(2),
  }
})

const dotGridGeometry = computed(() => {
  const pad = props.width * 0.14
  const step = (props.width - pad * 2) / 2
  const r = props.width * 0.068
  return { pad, step, r }
})
</script>

<template>
  <svg
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    class="block overflow-visible"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <linearGradient :id="gradId" x1="10%" y1="10%" x2="90%" y2="90%">
        <stop offset="0%" :style="{ stopColor: stops[0] }" />
        <stop offset="100%" :style="{ stopColor: stops[1] }" />
      </linearGradient>
    </defs>

    <!-- Linked double-capsule (chrome://welcome/ yellow & green pill motif) -->
    <template v-if="shape === 'double-pill'">
      <rect :x="0" :y="0" :width="width * 0.58" :height="height" :rx="height / 2" :fill="fillUrl" />
      <rect
        :x="width * 0.42"
        :y="0"
        :width="width * 0.58"
        :height="height"
        :rx="height / 2"
        :fill="fillUrl"
        opacity="0.86"
      />
    </template>

    <!-- Linked faceted capsule (chrome://welcome/ blue faceted pill motif) -->
    <template v-else-if="shape === 'faceted-pill'">
      <rect :x="0" :y="0" :width="width" :height="height" :rx="height * 0.36" :fill="fillUrl" />
      <circle
        :cx="width / 2"
        :cy="height / 2"
        :r="height * 0.22"
        fill="var(--md-sys-color-surface-container)"
        opacity="0.48"
      />
    </template>

    <!-- Soft rounded triangle -->
    <path
      v-else-if="shape === 'triangle'"
      :d="triangleGeometry.d"
      :fill="fillUrl"
      stroke-linejoin="round"
      :stroke-width="triangleGeometry.strokeWidth"
      :stroke="fillUrl"
    />

    <!-- Soft rounded squircle -->
    <rect
      v-else-if="shape === 'squircle'"
      x="0.5"
      y="0.5"
      :width="width - 1"
      :height="height - 1"
      :rx="Math.min(width, height) * 0.28"
      :fill="fillUrl"
    />

    <!-- 4-point sparkle -->
    <path
      v-else-if="shape === 'sparkle'"
      :d="`M${width / 2} 0 Q${width / 2} ${height / 2} ${width} ${height / 2} Q${width / 2} ${height / 2} ${width / 2} ${height} Q${width / 2} ${height / 2} 0 ${height / 2} Q${width / 2} ${height / 2} ${width / 2} 0 Z`"
      :fill="fillUrl"
    />

    <!-- Neutral circle -->
    <circle
      v-else-if="shape === 'circle'"
      :cx="width / 2"
      :cy="height / 2"
      :r="Math.min(width, height) / 2"
      :fill="fillUrl"
    />

    <!-- Neutral mini capsule -->
    <rect
      v-else-if="shape === 'mini-pill'"
      x="0"
      y="0"
      :width="width"
      :height="height"
      :rx="height / 2"
      :fill="fillUrl"
    />

    <!-- 3x3 dot matrix -->
    <g v-else-if="shape === 'dot-grid'" :fill="stops[0]">
      <template v-for="row in 3" :key="row">
        <circle
          v-for="col in 3"
          :key="`${row}-${col}`"
          :cx="dotGridGeometry.pad + (col - 1) * dotGridGeometry.step"
          :cy="dotGridGeometry.pad + (row - 1) * dotGridGeometry.step"
          :r="dotGridGeometry.r"
        />
      </template>
    </g>
  </svg>
</template>
