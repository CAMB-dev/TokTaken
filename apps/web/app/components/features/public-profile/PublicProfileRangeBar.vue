<script setup lang="ts">
import type { PublicProfileRange } from '@toktaken/shared'

const range = defineModel<PublicProfileRange>({ required: true })

defineProps<{
  isFetching?: boolean
}>()

const RANGE_OPTIONS: ReadonlyArray<{ value: PublicProfileRange; label: string }> = [
  { value: 'last_7d', label: '近 7 天' },
  { value: 'last_30d', label: '近 30 天' },
  { value: 'this_year', label: '今年' },
]
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-2.5">
      <h2 class="ds-title-s text-muted-foreground">数据概览</h2>
      <span v-if="isFetching" class="ds-micro text-muted-foreground" aria-live="polite">
        正在更新…
      </span>
    </div>

    <div
      class="inline-flex items-center rounded-full bg-card p-1"
      role="group"
      aria-label="统计周期"
    >
      <button
        v-for="opt in RANGE_OPTIONS"
        :key="opt.value"
        type="button"
        :aria-pressed="range === opt.value"
        :class="[
          'inline-flex h-8 cursor-pointer items-center rounded-full px-3.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          range === opt.value
            ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
            : 'text-muted-foreground hover:text-foreground',
        ]"
        @click="range = opt.value"
      >
        {{ opt.label }}
      </button>
    </div>
  </div>
</template>
