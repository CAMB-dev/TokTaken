<script setup lang="ts">
import type {
  PublicLeaderboardEntry,
  PublicLeaderboardSortBy,
  PublicLeaderboardSummary,
} from '@toktaken/shared'
import { computed } from 'vue'
import { formatLeaderboardMetricValue, leaderboardSortLabel } from '~/lib/public-leaderboard'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

const props = defineProps<{
  summary: PublicLeaderboardSummary
  viewerEntry: PublicLeaderboardEntry | null
  isUserPublic: boolean
  sortBy: PublicLeaderboardSortBy
}>()

const emit = defineEmits<{
  'open-settings': []
}>()

const viewerMetricCaption = computed(() => {
  if (!props.viewerEntry) return null
  return `${leaderboardSortLabel(props.sortBy)} ${formatLeaderboardMetricValue(props.viewerEntry, props.sortBy)}`
})
</script>

<template>
  <section
    class="grid grid-cols-1 gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
    aria-label="公开排行榜核心概览"
  >
    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">我的排名</span>
        <GoogleIcon name="leaderboard" :size="20" class="text-muted-foreground" />
      </div>

      <div class="mt-4">
        <template v-if="viewerEntry">
          <div class="flex items-baseline gap-1">
            <span class="ds-figure text-foreground">#{{ viewerEntry.rank }}</span>
            <span class="ds-unit">/ {{ formatExactNumber(summary.activeDeveloperCount) }} 人</span>
          </div>
          <p class="ds-micro mt-2 text-muted-foreground">{{ viewerMetricCaption }}</p>
        </template>

        <template v-else-if="isUserPublic">
          <p class="ds-figure--md text-foreground">暂无排行</p>
          <p class="ds-micro mt-2 text-muted-foreground">已开启公开主页，本周期暂无上报记录</p>
        </template>

        <template v-else>
          <p class="ds-figure--md text-foreground">未参与</p>
          <p class="ds-micro mt-2 text-muted-foreground">
            仅收录已公开主页 ·
            <button
              type="button"
              class="font-medium text-primary hover:underline"
              @click="emit('open-settings')"
            >
              开启公开
            </button>
          </p>
        </template>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">上榜开发者</span>
        <GoogleIcon name="groups" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <div class="flex items-baseline gap-1">
          <span class="ds-figure text-foreground">{{ formatExactNumber(summary.activeDeveloperCount) }}</span>
          <span class="ds-unit">人</span>
        </div>
        <p class="ds-micro mt-2 text-muted-foreground">
          共 {{ formatExactNumber(summary.publicProfileCount) }} 个已公开主页
        </p>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">社区总 Token</span>
        <GoogleIcon name="toll" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <div class="flex items-baseline gap-1">
          <span class="ds-figure text-foreground">{{ formatCompactTokens(summary.totalTokens) }}</span>
        </div>
        <p class="ds-micro mt-2 text-muted-foreground">
          共 {{ formatExactNumber(summary.turnCount) }} 轮对话
        </p>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">平均缓存命中率</span>
        <GoogleIcon name="bolt" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <div class="flex items-baseline gap-1">
          <span class="ds-figure text-foreground">{{ formatPercent(summary.avgCacheHitRate) }}</span>
        </div>
        <p class="ds-micro mt-2 text-muted-foreground">
          思考 Token {{ formatCompactTokens(summary.reasoningTokens) }}
        </p>
      </div>
    </article>
  </section>
</template>
