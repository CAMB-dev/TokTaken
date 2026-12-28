<script setup lang="ts">
import type { PublicLeaderboardRange, PublicLeaderboardSortBy } from '@toktaken/shared'
import {
  PUBLIC_LEADERBOARD_RANGE_OPTIONS,
  PUBLIC_LEADERBOARD_SORT_OPTIONS,
} from '~/lib/public-leaderboard'

const range = defineModel<PublicLeaderboardRange>('range', { required: true })
const sortBy = defineModel<PublicLeaderboardSortBy>('sortBy', { required: true })

defineProps<{
  isFetching?: boolean
}>()
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div
      class="inline-flex flex-wrap items-center rounded-full bg-card p-1"
      role="group"
      aria-label="排行维度"
    >
      <button
        v-for="opt in PUBLIC_LEADERBOARD_SORT_OPTIONS"
        :key="opt.value"
        type="button"
        :aria-pressed="sortBy === opt.value"
        :class="[
          'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          sortBy === opt.value
            ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
            : 'text-muted-foreground hover:text-foreground',
        ]"
        @click="sortBy = opt.value"
      >
        <GoogleIcon :name="opt.icon" :size="15" />
        <span>{{ opt.label }}</span>
      </button>
    </div>

    <div class="flex items-center gap-2">
      <span v-if="isFetching" class="ds-micro text-muted-foreground" aria-live="polite">
        正在更新…
      </span>
      <MenuSelect
        v-model="range"
        label="统计周期"
        :options="PUBLIC_LEADERBOARD_RANGE_OPTIONS"
      />
    </div>
  </div>
</template>
