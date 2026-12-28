<script setup lang="ts">
import type {
  OverviewTokenBreakdown,
  PublicProfileDimensionItem,
  PublicProfileHeatmapSummary,
  PublicProfileSummary,
} from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatAgentDurationMs,
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatPercent,
} from '~/lib/telemetry-format'

const props = defineProps<{
  summary: PublicProfileSummary
  heatmapSummary: PublicProfileHeatmapSummary
  topModel: PublicProfileDimensionItem | null
  topHarness: PublicProfileDimensionItem | null
  rangeLabel: string
}>()

const tokenBreakdown = computed<OverviewTokenBreakdown>(() => ({
  inputTokens: props.summary.inputTokens,
  normalOutputTokens: props.summary.normalOutputTokens,
  reasoningTokens: props.summary.reasoningTokens,
  cacheReadTokens: props.summary.cacheReadTokens,
  cacheWriteTokens: props.summary.cacheWriteTokens,
}))
</script>

<template>
  <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="核心公开指标">
    <div class="flex flex-col justify-between rounded-[20px] bg-card p-5">
      <div>
        <div class="flex items-center justify-between gap-2 text-muted-foreground">
          <span class="ds-label-l text-muted-foreground">{{ rangeLabel }}总 Token</span>
          <GoogleIcon name="toll" :size="18" />
        </div>
        <p
          class="ds-num mt-2.5 text-[28px] font-normal leading-tight text-foreground"
          :title="`${formatExactNumber(summary.totalTokens)} Token`"
        >
          {{ formatCompactTokens(summary.totalTokens) }}
        </p>
      </div>
      <div class="mt-4">
        <OverviewTokenSplitBar
          :breakdown="tokenBreakdown"
          :total-tokens="summary.totalTokens"
        />
      </div>
    </div>

    <div class="flex flex-col justify-between rounded-[20px] bg-card p-5">
      <div>
        <div class="flex items-center justify-between gap-2 text-muted-foreground">
          <span class="ds-label-l text-muted-foreground">Agent 运行时长</span>
          <GoogleIcon name="timer" :size="18" />
        </div>
        <p class="ds-num mt-2.5 text-[28px] font-normal leading-tight text-foreground">
          {{
            summary.totalTurnDurationMs > 0
              ? formatAgentDurationMs(summary.totalTurnDurationMs)
              : '—'
          }}
        </p>
      </div>
      <div class="mt-4 space-y-1.5">
        <div class="ds-micro flex items-center justify-between gap-2">
          <span class="text-muted-foreground">对话轮次</span>
          <span class="ds-num font-medium text-foreground">
            {{ formatExactNumber(summary.turnCount) }} 轮
          </span>
        </div>
        <div class="ds-micro flex items-center justify-between gap-2">
          <span class="text-muted-foreground">单轮均耗</span>
          <span class="ds-num font-medium text-foreground">
            {{ formatDurationMs(summary.avgTurnDurationMs) }}
          </span>
        </div>
      </div>
    </div>

    <div class="flex flex-col justify-between rounded-[20px] bg-card p-5">
      <div>
        <div class="flex items-center justify-between gap-2 text-muted-foreground">
          <span class="ds-label-l text-muted-foreground">过去一年活跃</span>
          <GoogleIcon name="local_fire_department" :size="18" />
        </div>
        <p class="ds-num mt-2.5 text-[28px] font-normal leading-tight text-foreground">
          {{ formatExactNumber(heatmapSummary.activeDays) }}
          <span class="ml-0.5 text-[14px] text-muted-foreground">天</span>
        </p>
      </div>
      <div class="mt-4 space-y-1.5">
        <div class="ds-micro flex items-center justify-between gap-2">
          <span class="text-muted-foreground">最长连续</span>
          <span class="ds-num font-medium text-foreground">
            {{ formatExactNumber(heatmapSummary.longestStreakDays) }} 天
          </span>
        </div>
        <div class="ds-micro flex items-center justify-between gap-2">
          <span class="text-muted-foreground">当前连续</span>
          <span class="ds-num font-medium text-foreground">
            {{ formatExactNumber(heatmapSummary.currentStreakDays) }} 天
          </span>
        </div>
      </div>
    </div>

    <div class="flex flex-col justify-between rounded-[20px] bg-card p-5">
      <div>
        <div class="flex items-center justify-between gap-2 text-muted-foreground">
          <span class="ds-label-l text-muted-foreground">主力技术栈</span>
          <GoogleIcon name="hub" :size="18" />
        </div>
        <p
          class="mt-2.5 truncate text-[20px] font-medium leading-snug text-foreground"
          :title="topModel?.label ?? undefined"
        >
          {{ topModel?.label ?? '暂无数据' }}
        </p>
        <p class="ds-micro mt-1 truncate text-muted-foreground">
          {{ topModel ? `模型占比 ${formatPercent(topModel.tokenShare)}` : '等待数据上报' }}
        </p>
      </div>
      <div class="mt-4 space-y-1.5">
        <div class="ds-micro flex items-center justify-between gap-2">
          <span class="text-muted-foreground">主力工具</span>
          <span class="truncate font-medium text-foreground" :title="topHarness?.label ?? undefined">
            {{ topHarness?.label ?? '—' }}
          </span>
        </div>
        <div class="ds-micro flex items-center justify-between gap-2">
          <span class="text-muted-foreground">覆盖范围</span>
          <span class="ds-num font-medium text-foreground">
            {{ summary.activeModelCount }} 模型 · {{ summary.activeHarnessCount }} 工具
          </span>
        </div>
      </div>
    </div>
  </section>
</template>
