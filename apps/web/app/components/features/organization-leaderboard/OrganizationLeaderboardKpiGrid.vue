<script setup lang="ts">
import type {
  OrganizationLeaderboardMemberEntry,
  OrganizationLeaderboardSortBy,
  OrganizationLeaderboardSummary,
} from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatOrgLeaderboardMetricValue,
  orgLeaderboardSortLabel,
} from '~/lib/organization-rankings-page'
import {
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatUsd,
} from '~/lib/telemetry-format'

const props = defineProps<{
  summary: OrganizationLeaderboardSummary
  viewerEntry: OrganizationLeaderboardMemberEntry | null
  sortBy: OrganizationLeaderboardSortBy
}>()

const viewerMetricCaption = computed(() => {
  if (!props.viewerEntry) return null
  return `${orgLeaderboardSortLabel(props.sortBy)} ${formatOrgLeaderboardMetricValue(props.viewerEntry, props.sortBy)}`
})
</script>

<template>
  <section
    class="grid grid-cols-1 gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
    aria-label="组织排行榜核心概览"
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
            <span class="ds-unit">/ {{ formatExactNumber(summary.activeMemberCount) }} 人</span>
          </div>
          <p class="ds-micro mt-2 text-muted-foreground">{{ viewerMetricCaption }}</p>
        </template>

        <template v-else>
          <p class="ds-figure--md text-foreground">暂无排行</p>
          <p class="ds-micro mt-2 text-muted-foreground">本周期暂无你的用量上报记录</p>
        </template>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">活跃成员</span>
        <GoogleIcon name="groups" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <div class="flex items-baseline gap-1">
          <span class="ds-figure text-foreground">
            {{ formatExactNumber(summary.activeMemberCount) }}
          </span>
          <span class="ds-unit">人</span>
        </div>
        <p class="ds-micro mt-2 text-muted-foreground">
          组织共 {{ formatExactNumber(summary.memberCount) }} 名成员
        </p>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">组织总 Token</span>
        <GoogleIcon name="toll" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <div class="flex items-baseline gap-1">
          <span class="ds-figure text-foreground">
            {{ formatCompactTokens(summary.totalTokens) }}
          </span>
        </div>
        <p class="ds-micro mt-2 text-muted-foreground">
          共 {{ formatExactNumber(summary.turnCount) }} 轮对话 · 思考
          {{ formatCompactTokens(summary.reasoningTokens) }}
        </p>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">预估总金额</span>
        <GoogleIcon name="payments" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <div class="flex items-baseline gap-1">
          <span
            class="ds-figure text-foreground"
            :title="`${formatExactUsd(summary.estimatedCostUsd)} USD`"
          >
            {{ formatUsd(summary.estimatedCostUsd) }}
          </span>
        </div>
        <p class="ds-micro mt-2 text-muted-foreground">
          平均缓存命中率 {{ formatPercent(summary.avgCacheHitRate) }}
        </p>
      </div>
    </article>
  </section>
</template>
