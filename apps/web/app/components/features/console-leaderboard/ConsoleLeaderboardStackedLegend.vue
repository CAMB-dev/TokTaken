<script setup lang="ts">
import type { SeriesVisualMeta } from '~/lib/leaderboard-stacked-chart'
import { STACKED_OTHER_SWATCH_BG } from '~/lib/leaderboard-stacked-chart'

const hoveredKey = defineModel<string | null>('hoveredKey', { default: null })

defineProps<{
  items: SeriesVisualMeta[]
}>()
</script>

<template>
  <div v-if="items.length > 0" class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label="图例">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      :class="[
        'inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 text-[12px] transition-opacity',
        hoveredKey && hoveredKey !== item.key ? 'opacity-35' : 'opacity-100',
        hoveredKey === item.key ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
      ]"
      @pointerenter="hoveredKey = item.key"
      @pointerleave="hoveredKey = null"
      @focus="hoveredKey = item.key"
      @blur="hoveredKey = null"
    >
      <span
        class="size-2.5 shrink-0 rounded-full ring-1 ring-(--md-sys-color-outline-variant)/50"
        :style="{ background: item.isOther ? STACKED_OTHER_SWATCH_BG : item.color }"
        aria-hidden="true"
      />
      <span class="max-w-[180px] truncate">{{ item.label }}</span>
    </button>
  </div>
</template>
