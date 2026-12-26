<script setup lang="ts">
import type { OverviewRankingSortBy } from '@toktaken/shared'
import { OVERVIEW_RANKING_SORT_OPTIONS } from '~/lib/overview-rankings'

defineProps<{
  label: string
}>()

const model = defineModel<OverviewRankingSortBy>({ required: true })
</script>

<template>
  <div
    class="inline-flex shrink-0 items-center rounded-full bg-(--md-sys-color-surface-container) p-0.5"
    role="group"
    :aria-label="label"
  >
    <button
      v-for="option in OVERVIEW_RANKING_SORT_OPTIONS"
      :key="option.value"
      type="button"
      :aria-pressed="model === option.value"
      :class="[
        'h-7 cursor-pointer rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        model === option.value
          ? 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
          : 'text-muted-foreground hover:text-foreground',
      ]"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>
