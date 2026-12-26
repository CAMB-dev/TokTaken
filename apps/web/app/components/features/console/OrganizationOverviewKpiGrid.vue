<script setup lang="ts">
import type {
  OrganizationOverviewTodayMetrics,
  OrganizationOverviewViewerRanking,
  OverviewComparisonDeltas,
  OverviewYesterdaySameTimeMetrics,
} from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatAgentDurationMs,
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatUsd,
} from '~/lib/telemetry-format'

const props = defineProps<{
  today: OrganizationOverviewTodayMetrics
  yesterdaySameTime: OverviewYesterdaySameTimeMetrics
  comparison: OverviewComparisonDeltas
  viewerRanking: OrganizationOverviewViewerRanking
  memberCount: number
  cutoffTime?: string
}>()

const perCapitaDurationTooltip = computed(() => {
  if (props.today.perCapitaAgentDurationMs === null) {
    return '今日暂无有效运行时长记录'
  }
  const perCapitaSeconds = Math.round(props.today.perCapitaAgentDurationMs / 1000)
  const durationMembers = props.today.activeTurnDurationMemberCount
  const denominatorLabel =
    durationMembers < props.today.activeMemberCount
      ? `计入 ${formatExactNumber(durationMembers)} 人`
      : `活跃 ${formatExactNumber(durationMembers)} 人`
  return `人均 ${formatExactNumber(perCapitaSeconds)} 秒 · 组织累计 ${formatAgentDurationMs(props.today.totalTurnDurationMs)} ÷ ${denominatorLabel}`
})
</script>

<template>
  <section
    class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
    aria-label="组织今日核心指标"
  >
    <OverviewStatCard title="组织总 Token" icon="toll">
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
    </OverviewStatCard>

    <OverviewStatCard title="总预估额度" icon="payments">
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
    </OverviewStatCard>

    <OrganizationViewerRankCard :viewer-ranking="viewerRanking" :member-count="memberCount" />

    <OverviewStatCard title="人均 Agent 运行时长" icon="timer">
      <p class="ds-figure mt-3" :title="perCapitaDurationTooltip">
        {{ formatAgentDurationMs(today.perCapitaAgentDurationMs) }}
      </p>
      <div class="mt-1.5">
        <DeltaBadge
          :rate="comparison.perCapitaAgentDurationDeltaRate ?? null"
          :baseline-value="
            yesterdaySameTime.perCapitaAgentDurationMs != null
              ? formatAgentDurationMs(yesterdaySameTime.perCapitaAgentDurationMs)
              : undefined
          "
          :cutoff-time="cutoffTime"
        />
      </div>
    </OverviewStatCard>
  </section>
</template>
