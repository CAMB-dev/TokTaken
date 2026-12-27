<script setup lang="ts">
import type {
  PersonalHarnessEfficiencyItem,
  PersonalModelEfficiencyItem,
  PersonalModelsToolsSummary,
} from '@toktaken/shared'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatTokensPerSec,
  formatUsd,
} from '~/lib/telemetry-format'

defineProps<{
  summary: PersonalModelsToolsSummary
  topModel: PersonalModelEfficiencyItem | null
  topHarness: PersonalHarnessEfficiencyItem | null
}>()
</script>

<template>
  <section
    class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
    aria-label="模型与工具核心概览"
  >
    <OverviewStatCard title="最常用模型" icon="psychology">
      <template v-if="topModel" #action>
        <span
          class="ds-num inline-flex h-6 items-center rounded-full bg-(--md-sys-color-secondary-container) px-2.5 text-xs font-medium text-(--md-sys-color-on-secondary-container)"
        >
          占比 {{ formatPercent(topModel.tokenShare) }}
        </span>
      </template>

      <p
        class="mt-3 truncate text-[22px] leading-8 font-medium text-foreground uppercase"
        :title="topModel?.label"
      >
        {{ topModel ? topModel.label : '—' }}
      </p>
      <p class="ds-micro ds-num mt-1.5 truncate text-muted-foreground">
        <template v-if="topModel">
          {{ formatCompactTokens(topModel.totalTokens) }} Token ·
          {{ formatUsd(topModel.estimatedCostUsd) }} USD · 缓存
          {{ formatPercent(topModel.cacheHitRate) }}
        </template>
        <template v-else>暂无模型调用记录</template>
      </p>

      <template #footer>
        <div class="ds-micro flex items-center justify-between gap-2 border-t pt-3">
          <span class="ds-num text-muted-foreground">
            速度 {{ formatTokensPerSec(topModel?.outputTokensPerSec) }}
          </span>
          <span class="ds-num font-medium text-foreground">
            共 {{ formatExactNumber(summary.activeModelCount) }} 个模型
          </span>
        </div>
      </template>
    </OverviewStatCard>

    <OverviewStatCard title="最常用 Harness" icon="hub">
      <template v-if="topHarness" #action>
        <span
          class="ds-num inline-flex h-6 items-center rounded-full bg-(--md-sys-color-secondary-container) px-2.5 text-xs font-medium text-(--md-sys-color-on-secondary-container)"
        >
          占比 {{ formatPercent(topHarness.tokenShare) }}
        </span>
      </template>

      <p
        class="mt-3 truncate text-[22px] leading-8 font-medium text-foreground uppercase"
        :title="topHarness?.label"
      >
        {{ topHarness ? topHarness.label : '—' }}
      </p>
      <p class="ds-micro ds-num mt-1.5 truncate text-muted-foreground">
        <template v-if="topHarness">
          {{ formatCompactTokens(topHarness.turnCount) }} 轮 ·
          {{ formatCompactTokens(topHarness.requestCount) }} 次请求 · 轮均
          {{ formatDurationMs(topHarness.avgTurnDurationMs) }}
        </template>
        <template v-else>暂无 Harness 调用记录</template>
      </p>

      <template #footer>
        <div class="ds-micro flex items-center justify-between gap-2 border-t pt-3">
          <span
            class="min-w-0 truncate text-muted-foreground"
            :title="topHarness?.topModels[0]?.label"
          >
            主用 {{ topHarness?.topModels[0]?.label ?? '—' }}
          </span>
          <span class="ds-num shrink-0 font-medium text-foreground">
            共 {{ formatExactNumber(summary.activeHarnessCount) }} 个工具
          </span>
        </div>
      </template>
    </OverviewStatCard>

    <OverviewStatCard title="Token 与额度" icon="toll">
      <template v-if="summary.cacheSavingsUsd > 0" #action>
        <span
          class="ds-num text-[11px] leading-4 text-(--ds-on-success)"
          :title="`缓存节省 ${formatExactUsd(summary.cacheSavingsUsd)} USD`"
        >
          缓存省 {{ formatUsd(summary.cacheSavingsUsd) }}
        </span>
      </template>

      <p class="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        <span
          class="ds-num text-[24px] leading-8 font-normal whitespace-nowrap text-foreground"
          :title="`${formatExactNumber(summary.totalTokens)} Token`"
        >
          {{ formatCompactTokens(summary.totalTokens) }}
        </span>
        <span class="text-base font-normal text-muted-foreground/45" aria-hidden="true">/</span>
        <span
          class="ds-num text-[17px] leading-6 font-normal whitespace-nowrap text-muted-foreground"
          :title="`${formatExactUsd(summary.estimatedCostUsd)} USD`"
        >
          {{ formatUsd(summary.estimatedCostUsd)
          }}<span class="ml-0.5 text-[11px] leading-4 text-muted-foreground">USD</span>
        </span>
      </p>

      <template #footer>
        <OverviewTokenSplitBar :breakdown="summary" :total-tokens="summary.totalTokens" />
      </template>
    </OverviewStatCard>

    <ModelsToolsSpeedCard :summary="summary" />
  </section>
</template>
