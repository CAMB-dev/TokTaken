<script setup lang="ts">
import type { OrganizationTrendsSummary } from '@toktaken/shared'
import {
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatUsd,
} from '~/lib/telemetry-format'

defineProps<{
  summary: OrganizationTrendsSummary
}>()
</script>

<template>
  <section
    class="grid grid-cols-1 gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
    aria-label="组织年度趋势核心概览"
  >
    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">年度累计 Token</span>
        <GoogleIcon name="toll" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <p
          class="ds-figure text-foreground"
          :title="`${formatExactNumber(summary.totalTokens)} Token`"
        >
          {{ formatCompactTokens(summary.totalTokens) }}
        </p>
        <p class="ds-micro mt-2 text-muted-foreground">
          {{ formatExactNumber(summary.turnCount) }} 轮 · {{ formatExactNumber(summary.requestCount) }} 次请求
        </p>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">年度预估总金额</span>
        <GoogleIcon name="payments" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <p
          class="ds-figure text-foreground"
          :title="`${formatExactUsd(summary.estimatedCostUsd)} USD`"
        >
          {{ formatUsd(summary.estimatedCostUsd) }}
        </p>
        <p class="ds-micro mt-2 text-muted-foreground">
          单轮均价 {{ summary.avgCostPerTurnUsd !== null ? formatUsd(summary.avgCostPerTurnUsd) : '—' }}
        </p>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">近 7 日活跃成员</span>
        <GoogleIcon name="groups" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <div class="flex items-baseline gap-1">
          <span class="ds-figure text-foreground">
            {{ formatExactNumber(summary.latestWeekActiveMemberCount) }}
          </span>
          <span class="ds-unit">/ {{ formatExactNumber(summary.memberCount) }} 人</span>
        </div>
        <p class="ds-micro mt-2 text-muted-foreground">
          单周峰值 {{ formatExactNumber(summary.peakWeekActiveMemberCount) }} 人 · 年度活跃
          {{ formatExactNumber(summary.annualActiveMemberCount) }} 人
        </p>
      </div>
    </article>

    <article class="ds-card flex flex-col justify-between p-6">
      <div class="flex items-center justify-between gap-2">
        <span class="ds-title-s text-muted-foreground">年度累计缓存节省</span>
        <GoogleIcon name="bolt" :size="20" class="text-muted-foreground" />
      </div>
      <div class="mt-4">
        <p
          class="ds-figure text-foreground"
          :title="`${formatExactUsd(summary.cacheSavingsUsd)} USD`"
        >
          {{ formatUsd(summary.cacheSavingsUsd) }}
        </p>
        <p class="ds-micro mt-2 text-muted-foreground">
          平均缓存命中率 {{ formatPercent(summary.avgCacheHitRate) }}
        </p>
      </div>
    </article>
  </section>
</template>
