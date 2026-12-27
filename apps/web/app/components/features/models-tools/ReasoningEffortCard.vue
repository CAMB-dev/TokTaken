<script setup lang="ts">
import type {
  OverviewRankingSortBy,
  PersonalModelsToolsSummary,
  PersonalReasoningEffortItem,
} from '@toktaken/shared'
import { computed, ref } from 'vue'
import {
  formatReasoningEffortChip,
  reasoningEffortBarClass,
  sortReasoningEffortsByMetric,
} from '~/lib/models-tools'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatPercent,
  formatUsd,
} from '~/lib/telemetry-format'

const props = defineProps<{
  summary: PersonalModelsToolsSummary
  efforts: PersonalReasoningEffortItem[]
  isFetching?: boolean
}>()

const sortBy = ref<OverviewRankingSortBy>('tokens')

const sortedEfforts = computed(() => sortReasoningEffortsByMetric(props.efforts, sortBy.value))

function effortShare(item: PersonalReasoningEffortItem): number {
  return sortBy.value === 'cost' ? item.costShare : item.tokenShare
}

function effortPrimaryValue(item: PersonalReasoningEffortItem): string {
  return sortBy.value === 'cost'
    ? formatUsd(item.estimatedCostUsd)
    : formatCompactTokens(item.totalTokens)
}
</script>

<template>
  <section
    class="ds-card ds-card--pad flex flex-col pt-[18px]"
    aria-label="推理强度分析"
  >
    <header class="flex items-center justify-between gap-3">
      <div class="ds-card__head min-w-0">
        <span class="ds-card__icon"><GoogleIcon name="tune" :size="20" /></span>
        <h2 class="ds-card__title truncate">推理强度</h2>
      </div>

      <OverviewRankingSortToggle v-model="sortBy" label="推理强度排序方式" />
    </header>

    <div
      class="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2"
      :title="`总输出 ${formatExactNumber(summary.outputTokens)} Token · 思考 ${formatExactNumber(summary.reasoningTokens)} Token`"
    >
      <div class="flex items-baseline gap-2">
        <span class="ds-figure ds-num leading-none text-foreground">
          {{ formatPercent(summary.reasoningShare) }}
        </span>
        <span class="ds-micro text-muted-foreground">思考 Token 占比</span>
      </div>

      <div class="ds-micro ds-num text-right leading-[18px] text-muted-foreground">
        <p>
          总输出 <span class="text-foreground">{{ formatCompactTokens(summary.outputTokens) }}</span> Token
        </p>
        <p>
          思考 <span class="text-foreground">{{ formatCompactTokens(summary.reasoningTokens) }}</span> Token
        </p>
      </div>
    </div>

    <div class="mt-6 flex-1">
      <div
        v-if="sortedEfforts.length === 0"
        class="flex min-h-[160px] items-center justify-center text-center"
      >
        <span class="ds-micro text-muted-foreground">当前时间段内暂无推理强度记录</span>
      </div>

      <ul
        v-else
        role="list"
        :class="['space-y-4 transition-opacity duration-150', isFetching && 'opacity-70']"
      >
        <li v-for="item in sortedEfforts" :key="item.key">
          <div class="flex items-baseline justify-between gap-3">
            <div class="flex min-w-0 items-center gap-2">
              <span
                :class="['size-2 shrink-0 rounded-full', reasoningEffortBarClass(item.key)]"
                aria-hidden="true"
              />
              <span class="text-sm font-medium text-foreground">
                {{ formatReasoningEffortChip(item.key) }}
              </span>
              <span
                v-if="item.key !== 'none'"
                class="ds-micro text-muted-foreground"
              >
                {{ item.key }}
              </span>
            </div>

            <div class="ds-num flex shrink-0 items-baseline gap-2 text-sm">
              <span class="font-medium text-foreground">{{ effortPrimaryValue(item) }}</span>
              <span class="min-w-[44px] text-right text-xs text-muted-foreground">
                {{ formatPercent(effortShare(item)) }}
              </span>
            </div>
          </div>

          <ProgressMeter
            class="mt-1.5 h-1.5"
            :value="effortShare(item)"
            :label="`${formatReasoningEffortChip(item.key)}占比`"
          />

          <p class="ds-micro ds-num mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted-foreground">
            <span>思考 {{ formatPercent(item.reasoningShare) }}</span>
            <span>轮均 {{ formatDurationMs(item.avgTurnDurationMs) }}</span>
          </p>
        </li>
      </ul>
    </div>
  </section>
</template>
