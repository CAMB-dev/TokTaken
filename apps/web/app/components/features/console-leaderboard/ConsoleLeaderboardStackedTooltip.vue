<script setup lang="ts">
import type { StackedTooltipSegmentRow } from '~/lib/leaderboard-stacked-chart'
import { useElementSize } from '@vueuse/core'
import { computed, useTemplateRef } from 'vue'
import { STACKED_OTHER_SWATCH_BG } from '~/lib/leaderboard-stacked-chart'
import { computeClampedTooltipPosition } from '~/lib/overview-charts'

const props = defineProps<{
  heading: string
  totalText: string
  rows: StackedTooltipSegmentRow[]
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
    gap: 14,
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
    class="ds-tip ds-tip--rich absolute z-20 min-w-[216px] max-w-[290px]"
    :style="positionStyle"
    aria-live="polite"
  >
    <div class="mb-2 flex items-center justify-between gap-4 border-b border-(--md-sys-color-outline-variant)/50 pb-1.5">
      <span class="ds-label-m ds-num text-foreground">{{ heading }}</span>
      <span class="ds-label-m ds-num text-foreground">{{ totalText }}</span>
    </div>

    <div v-if="rows.length === 0" class="ds-micro text-muted-foreground">
      该时段暂无记录
    </div>

    <div v-else class="space-y-1">
      <div
        v-for="row in rows"
        :key="row.key"
        class="flex items-center justify-between gap-3 text-[12px] leading-4"
      >
        <div class="flex min-w-0 items-center gap-1.5">
          <span
            class="size-2 shrink-0 rounded-full ring-1 ring-(--md-sys-color-outline-variant)/40"
            :style="{ background: row.isOther ? STACKED_OTHER_SWATCH_BG : row.color }"
            aria-hidden="true"
          />
          <span class="truncate text-foreground">{{ row.label }}</span>
        </div>
        <div class="ds-num flex shrink-0 items-baseline gap-1.5">
          <span class="font-medium text-foreground">{{ row.formattedValue }}</span>
          <span class="w-10 text-right text-[11px] text-muted-foreground">{{ row.formattedShare }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
