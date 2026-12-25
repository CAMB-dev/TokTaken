<script setup lang="ts">
import type { OverviewChartTooltipRow } from '~/lib/overview-charts'
import { useElementSize } from '@vueuse/core'
import { computed, useTemplateRef } from 'vue'
import { computeClampedTooltipPosition } from '~/lib/overview-charts'

const props = defineProps<{
  heading: string
  badge?: string
  rows: OverviewChartTooltipRow[]
  anchorX: number
  anchorY: number
  containerWidth: number
  containerHeight: number
}>()

const tipRef = useTemplateRef<HTMLElement>('tip')
const { width: tipWidth, height: tipHeight } = useElementSize(tipRef)

const positionStyle = computed(() => {
  const pos = computeClampedTooltipPosition({
    containerWidth: props.containerWidth,
    containerHeight: props.containerHeight,
    anchorX: props.anchorX,
    anchorY: props.anchorY,
    tipWidth: tipWidth.value,
    tipHeight: tipHeight.value,
  })
  return {
    left: `${pos.left}px`,
    top: `${pos.top}px`,
  }
})
</script>

<template>
  <div
    ref="tip"
    class="ds-tip ds-tip--rich absolute z-20"
    :style="positionStyle"
    aria-live="polite"
  >
    <p class="ds-tip__head ds-num flex items-center gap-1.5">
      <span>{{ heading }}</span>
      <span v-if="badge" class="ds-tag">{{ badge }}</span>
    </p>
    <div class="grid grid-cols-[12px_max-content_max-content] items-center gap-x-2 gap-y-0.5 leading-5">
      <template v-for="row in rows" :key="row.label">
        <span
          v-if="row.color && row.dashed"
          class="inline-block h-0 w-3 border-t-2 border-dashed"
          :style="{ borderColor: row.color, opacity: row.opacity ?? 1 }"
        />
        <span
          v-else-if="row.color"
          class="ds-tip__key"
          :style="{ background: row.color, opacity: row.opacity ?? 1 }"
        />
        <span v-else aria-hidden="true" />
        <span class="ds-tip__val" :class="row.muted ? 'text-muted-foreground' : ''">
          {{ row.value }}
        </span>
        <span class="ds-tip__name">{{ row.label }}</span>
      </template>
    </div>
  </div>
</template>
