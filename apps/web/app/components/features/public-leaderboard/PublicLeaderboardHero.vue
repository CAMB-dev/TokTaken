<script setup lang="ts">
import type {
  PublicLeaderboardRange,
  PublicLeaderboardSortBy,
  PublicLeaderboardSummary,
} from '@toktaken/shared'
import {
  PUBLIC_LEADERBOARD_RANGE_OPTIONS,
  PUBLIC_LEADERBOARD_SORT_OPTIONS,
} from '~/lib/public-leaderboard'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

defineProps<{
  range: PublicLeaderboardRange
  sortBy: PublicLeaderboardSortBy
  summary: PublicLeaderboardSummary | null
  isFetching?: boolean
}>()

const emit = defineEmits<{
  'update:range': [range: PublicLeaderboardRange]
  'update:sortBy': [sortBy: PublicLeaderboardSortBy]
}>()
</script>

<template>
  <section class="flex flex-col items-center pt-6 pb-8 text-center sm:pt-10 sm:pb-9">
    <div class="flex items-center justify-center gap-4 sm:gap-6" aria-hidden="true">
      <span class="ds-public-motif ds-public-motif--blue hidden sm:inline-flex">
        <GoogleIcon name="toll" :size="18" :filled="true" />
      </span>

      <div
        class="ds-avatar-scallop flex size-[82px] items-center justify-center bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) sm:size-[88px]"
      >
        <GoogleIcon name="emoji_events" :size="36" :filled="true" />
      </div>

      <span class="ds-public-motif ds-public-motif--purple hidden sm:inline-flex">
        <GoogleIcon name="psychology" :size="18" :filled="true" />
      </span>
    </div>

    <span
      class="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-3.5 py-1 text-[12px] font-medium text-foreground"
    >
      仅统计公开主页账号
    </span>

    <h1
      class="mt-3 text-[28px] font-normal leading-tight tracking-[-0.015em] text-foreground sm:text-[32px]"
    >
      TokTaken 公开排行榜
    </h1>

    <p class="mt-2 max-w-[540px] text-[14px] text-muted-foreground">
      汇聚主动开启「公开个人主页」的开发者汇总数据，点击任意开发者即可查看完整公开主页。
    </p>

    <div
      class="mt-6 flex flex-wrap items-center justify-center gap-2"
      role="group"
      aria-label="统计周期"
    >
      <button
        v-for="opt in PUBLIC_LEADERBOARD_RANGE_OPTIONS"
        :key="opt.value"
        type="button"
        :aria-pressed="range === opt.value"
        :class="[
          'inline-flex h-9 items-center rounded-full border px-4 text-[13px] transition-colors',
          range === opt.value
            ? 'border-transparent bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
            : 'border-border/80 bg-card font-normal text-foreground hover:bg-(--md-sys-color-surface-container-high)',
        ]"
        @click="emit('update:range', opt.value)"
      >
        {{ opt.label }}
      </button>
    </div>

    <div
      class="mt-2.5 flex flex-wrap items-center justify-center gap-1.5"
      role="group"
      aria-label="排行维度"
    >
      <button
        v-for="opt in PUBLIC_LEADERBOARD_SORT_OPTIONS"
        :key="opt.value"
        type="button"
        :aria-pressed="sortBy === opt.value"
        :class="[
          'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] transition-colors',
          sortBy === opt.value
            ? 'bg-primary font-medium text-primary-foreground'
            : 'bg-card/85 text-muted-foreground hover:bg-card hover:text-foreground',
        ]"
        @click="emit('update:sortBy', opt.value)"
      >
        <GoogleIcon :name="opt.icon" :size="15" />
        <span>{{ opt.label }}</span>
      </button>
    </div>

    <div
      v-if="summary && summary.activeDeveloperCount > 0"
      class="ds-micro mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-muted-foreground"
    >
      <span>
        活跃 <strong class="ds-num font-medium text-foreground">{{ formatExactNumber(summary.activeDeveloperCount) }}</strong> / {{ formatExactNumber(summary.publicProfileCount) }} 位公开开发者
      </span>
      <span>
        累计 <strong class="ds-num font-medium text-foreground">{{ formatCompactTokens(summary.totalTokens) }}</strong> Token
      </span>
      <span>
        <strong class="ds-num font-medium text-foreground">{{ formatExactNumber(summary.turnCount) }}</strong> 轮对话
      </span>
      <span>
        平均缓存命中 <strong class="ds-num font-medium text-foreground">{{ formatPercent(summary.avgCacheHitRate) }}</strong>
      </span>
    </div>

    <span v-if="isFetching" class="ds-micro mt-2 text-muted-foreground" aria-live="polite">
      正在更新排行…
    </span>
  </section>
</template>
