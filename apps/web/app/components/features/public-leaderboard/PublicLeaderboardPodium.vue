<script setup lang="ts">
import type { PublicLeaderboardEntry, PublicLeaderboardSortBy } from '@toktaken/shared'
import { computed } from 'vue'
import { formatLeaderboardMetricValue, leaderboardSortLabel } from '~/lib/public-leaderboard'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

const props = defineProps<{
  entries: PublicLeaderboardEntry[]
  sortBy: PublicLeaderboardSortBy
  currentUserSlug?: string | null
}>()

interface PodiumSlot {
  entry: PublicLeaderboardEntry
  position: 1 | 2 | 3
  badgeClass: string
  orderClass: string
}

const podiumSlots = computed<PodiumSlot[]>(() => {
  const [first, second, third] = props.entries
  if (!first || !second || !third) return []

  return [
    {
      entry: second,
      position: 2,
      badgeClass: 'bg-(--md-sys-color-surface-container-high) text-foreground',
      orderClass: 'sm:order-1 sm:mt-4',
    },
    {
      entry: first,
      position: 1,
      badgeClass: 'bg-(--ds-tone-yellow) text-(--ds-on-tone-yellow)',
      orderClass: 'sm:order-2',
    },
    {
      entry: third,
      position: 3,
      badgeClass: 'bg-(--ds-tone-orange) text-(--ds-on-tone-orange)',
      orderClass: 'sm:order-3 sm:mt-6',
    },
  ]
})

function isViewer(slug: string): boolean {
  return Boolean(props.currentUserSlug && props.currentUserSlug.toLowerCase() === slug.toLowerCase())
}
</script>

<template>
  <section
    v-if="podiumSlots.length === 3"
    class="grid items-start gap-4 sm:grid-cols-3"
    aria-label="前三名开发者"
  >
    <NuxtLink
      v-for="slot in podiumSlots"
      :key="slot.entry.personalSlug"
      :to="`/u/${slot.entry.personalSlug}`"
      :class="[
        'group flex flex-col items-center rounded-[22px] bg-card p-5 text-center transition-shadow duration-200 hover:shadow-(--ds-elevation-popover)',
        slot.orderClass,
      ]"
    >
      <span
        :class="[
          'ds-num inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[12px] font-medium',
          slot.badgeClass,
        ]"
      >
        <GoogleIcon v-if="slot.position === 1" name="emoji_events" :size="14" :filled="true" />
        <span>#{{ slot.entry.rank }}</span>
      </span>

      <div
        :class="[
          'mt-3 flex shrink-0 items-center justify-center overflow-hidden bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container)',
          slot.position === 1
            ? 'ds-avatar-scallop size-[76px]'
            : 'size-[62px] rounded-full',
        ]"
      >
        <img
          v-if="slot.entry.avatarUrl"
          :src="slot.entry.avatarUrl"
          :alt="slot.entry.displayName"
          class="size-full object-cover"
        >
        <span v-else class="text-[20px] font-medium select-none">
          {{ slot.entry.initials }}
        </span>
      </div>

      <div class="mt-3 flex max-w-full items-center justify-center gap-1.5">
        <p class="ds-title-m truncate text-foreground group-hover:text-primary">
          {{ slot.entry.displayName }}
        </p>
        <span
          v-if="isViewer(slot.entry.personalSlug)"
          class="shrink-0 rounded-full bg-(--md-sys-color-secondary-container) px-1.5 py-0.5 text-[11px] font-medium text-(--md-sys-color-on-secondary-container)"
        >
          我
        </span>
      </div>
      <p class="ds-micro truncate text-muted-foreground">@{{ slot.entry.personalSlug }}</p>

      <div class="mt-4 w-full rounded-[14px] bg-(--md-sys-color-surface-container-low) px-3 py-2.5">
        <p class="ds-micro text-muted-foreground">{{ leaderboardSortLabel(sortBy) }}</p>
        <p class="ds-num mt-0.5 text-[22px] font-normal text-foreground">
          {{ formatLeaderboardMetricValue(slot.entry, sortBy) }}
        </p>
        <p class="ds-micro ds-num mt-1 text-muted-foreground">
          {{ formatCompactTokens(slot.entry.totalTokens) }} Token ·
          {{ formatExactNumber(slot.entry.turnCount) }} 轮 ·
          缓存 {{ formatPercent(slot.entry.cacheHitRate) }}
        </p>
      </div>

      <p
        v-if="slot.entry.topModel"
        class="ds-micro mt-3 max-w-full truncate text-muted-foreground"
        :title="slot.entry.topModel"
      >
        主力 {{ slot.entry.topModel }}
      </p>
    </NuxtLink>
  </section>
</template>
