<script setup lang="ts">
import type {
  OverviewComparisonDeltas,
  OverviewTodayMetrics,
  OverviewYesterdaySameTimeMetrics,
} from '@toktaken/shared'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatExactUsd,
  formatUsd,
} from '~/lib/telemetry-format'

export interface OverviewCoverageCard {
  title: string
  icon: string
  primaryCount: number
  primaryUnit: string
  primaryLabel: string
  secondaryCount: number
  secondaryUnit: string
  secondaryLabel: string
  footerLabel: string
  footerValue: string
}

defineProps<{
  today: OverviewTodayMetrics
  yesterdaySameTime: OverviewYesterdaySameTimeMetrics
  comparison: OverviewComparisonDeltas
  coverageCard: OverviewCoverageCard
  cutoffTime?: string
}>()
</script>

<template>
  <section
    class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
    aria-label="今日核心指标"
  >
    <OverviewStatCard title="总 Token" icon="toll">
      <p class="ds-figure mt-3" :title="formatExactNumber(today.totalTokens)">
        {{ formatCompactTokens(today.totalTokens) }}
      </p>
      <div class="mt-1.5">
        <DeltaBadge
          :rate="comparison.totalTokensDeltaRate"
          :baseline-value="formatCompactTokens(yesterdaySameTime.totalTokens)"
          :cutoff-time="cutoffTime"
        />
      </div>
      <template #footer>
        <OverviewTokenSplitBar :breakdown="today" :total-tokens="today.totalTokens" />
      </template>
    </OverviewStatCard>

    <OverviewStatCard title="预估价值" icon="payments">
      <p class="ds-figure mt-3" :title="formatExactUsd(today.estimatedCostUsd)">
        {{ formatUsd(today.estimatedCostUsd) }}<span class="ds-unit">USD</span>
      </p>
      <div class="mt-1.5">
        <DeltaBadge
          :rate="comparison.estimatedCostDeltaRate"
          :baseline-value="formatUsd(yesterdaySameTime.estimatedCostUsd)"
          :cutoff-time="cutoffTime"
        />
      </div>
      <template #footer>
        <div class="ds-micro flex items-center justify-between gap-2 border-t pt-3">
          <span class="text-muted-foreground">缓存节省</span>
          <span
            class="ds-num font-medium text-foreground"
            :title="today.cacheSavingsUsd > 0 ? formatExactUsd(today.cacheSavingsUsd) : undefined"
          >
            {{ today.cacheSavingsUsd > 0 ? formatUsd(today.cacheSavingsUsd) : '—' }}
          </span>
        </div>
      </template>
    </OverviewStatCard>

    <OverviewStatCard title="轮次与请求数" icon="forum">
      <p class="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span class="ds-figure" :title="`${formatExactNumber(today.turnCount)} 轮`">
          {{ formatCompactTokens(today.turnCount) }}<span class="ds-unit">轮</span>
        </span>
        <span class="text-xl font-normal text-muted-foreground/50" aria-hidden="true">/</span>
        <span
          class="ds-num text-[22px] leading-7 font-normal text-muted-foreground"
          :title="`${formatExactNumber(today.requestCount)} 次请求`"
        >
          {{ formatCompactTokens(today.requestCount) }}<span class="ds-unit">次</span>
        </span>
      </p>
      <div class="mt-1.5">
        <DeltaBadge
          :rate="comparison.turnCountDeltaRate"
          :baseline-value="`${formatExactNumber(yesterdaySameTime.turnCount)} 轮 · ${formatExactNumber(yesterdaySameTime.requestCount)} 次`"
          :cutoff-time="cutoffTime"
        />
      </div>
      <template #footer>
        <div class="flex justify-end border-t pt-3">
          <span class="ds-micro ds-num text-muted-foreground">
            轮均耗时 {{ formatDurationMs(today.avgTurnDurationMs) }}
          </span>
        </div>
      </template>
    </OverviewStatCard>

    <OverviewStatCard :title="coverageCard.title" :icon="coverageCard.icon">
      <div class="mt-3 grid grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)] gap-3">
        <div>
          <p class="ds-figure" :title="formatExactNumber(coverageCard.primaryCount)">
            {{ formatCompactTokens(coverageCard.primaryCount)
            }}<span class="ds-unit">{{ coverageCard.primaryUnit }}</span>
          </p>
          <p class="ds-micro mt-1 text-muted-foreground">{{ coverageCard.primaryLabel }}</p>
        </div>
        <div>
          <p class="ds-figure" :title="formatExactNumber(coverageCard.secondaryCount)">
            {{ formatCompactTokens(coverageCard.secondaryCount)
            }}<span class="ds-unit">{{ coverageCard.secondaryUnit }}</span>
          </p>
          <p class="ds-micro mt-1 text-muted-foreground">{{ coverageCard.secondaryLabel }}</p>
        </div>
      </div>
      <template #footer>
        <div class="ds-micro flex items-center justify-between gap-2 border-t pt-3">
          <span class="text-muted-foreground">{{ coverageCard.footerLabel }}</span>
          <span class="ds-num font-medium text-foreground">{{ coverageCard.footerValue }}</span>
        </div>
      </template>
    </OverviewStatCard>
  </section>
</template>
