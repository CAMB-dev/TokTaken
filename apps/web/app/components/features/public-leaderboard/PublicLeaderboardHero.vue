<script setup lang="ts">
import type { PublicLeaderboardSummary } from '@toktaken/shared'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

defineProps<{
  summary: PublicLeaderboardSummary | null
}>()
</script>

<template>
  <section class="relative flex flex-col items-center pt-6 pb-5 text-center sm:pt-10 sm:pb-6">
    <PublicHeroBackdrop variant="leaderboard" />

    <div class="relative z-10 flex w-full flex-col items-center">
      <PublicLeaderboardHeroStage :summary="summary" />

      <h1
        class="mt-4 text-[28px] font-normal leading-tight tracking-[-0.015em] text-foreground sm:text-[32px]"
      >
        TokTaken 公开排行榜
      </h1>

      <p class="mt-2 max-w-[540px] text-[14px] text-muted-foreground">
        汇聚主动开启「公开个人主页」的开发者汇总数据，点击任意开发者即可查看完整公开主页。
      </p>

      <div
        v-if="summary && summary.activeDeveloperCount > 0"
        class="ds-micro mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-muted-foreground"
      >
        <span>
          活跃
          <strong class="ds-num font-medium text-foreground">
            {{ formatExactNumber(summary.activeDeveloperCount) }}
          </strong>
          / {{ formatExactNumber(summary.publicProfileCount) }} 位公开开发者
        </span>
        <span>
          累计
          <strong class="ds-num font-medium text-foreground">
            {{ formatCompactTokens(summary.totalTokens) }}
          </strong>
          Token
        </span>
        <span>
          <strong class="ds-num font-medium text-foreground">
            {{ formatExactNumber(summary.turnCount) }}
          </strong>
          轮对话
        </span>
        <span>
          平均缓存命中
          <strong class="ds-num font-medium text-foreground">
            {{ formatPercent(summary.avgCacheHitRate) }}
          </strong>
        </span>
      </div>
    </div>
  </section>
</template>
