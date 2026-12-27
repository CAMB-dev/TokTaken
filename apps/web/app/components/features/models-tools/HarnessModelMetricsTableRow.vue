<script setup lang="ts">
import type { OverviewRankingSortBy, PersonalHarnessModelPoint } from '@toktaken/shared'
import type { HarnessModelTableSortKey } from '~/lib/models-tools'
import {
  formatAgentDurationMs,
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatTokensPerSec,
  formatUsd,
} from '~/lib/telemetry-format'

defineProps<{
  row: PersonalHarnessModelPoint
  rank: number
  isTop: boolean
  isSelected: boolean
  harnessColor: string
  shareMetric: OverviewRankingSortBy
  sortKey: HarnessModelTableSortKey
}>()

const emit = defineEmits<{
  toggle: [harness: string, model: string]
}>()

function rankBadgeClass(rank: number): string {
  if (rank === 1) {
    return 'inline-flex size-6 items-center justify-center rounded-full bg-(--md-sys-color-secondary-container) text-xs font-medium text-(--md-sys-color-on-secondary-container) ds-num'
  }
  if (rank <= 3) {
    return 'inline-flex size-6 items-center justify-center rounded-full bg-(--md-sys-color-surface-container-high) text-xs font-medium text-foreground ds-num'
  }
  return 'inline-flex size-6 items-center justify-center text-xs text-muted-foreground ds-num'
}
</script>

<template>
  <tr
    tabindex="0"
    :class="[
      'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary',
      isSelected && 'bg-(--md-sys-color-secondary-container)/30',
    ]"
    @click="emit('toggle', row.harness, row.model)"
    @keydown.enter.prevent="emit('toggle', row.harness, row.model)"
    @keydown.space.prevent="emit('toggle', row.harness, row.model)"
  >
    <td class="!pr-2">
      <span :class="rankBadgeClass(rank)">{{ rank }}</span>
    </td>
    <td class="!pl-2">
      <div class="flex min-w-0 items-center gap-2">
        <span class="max-w-[240px] truncate font-medium text-foreground" :title="row.model">
          {{ row.model }}
        </span>
        <span
          v-if="isTop"
          class="inline-flex h-5 shrink-0 items-center rounded-full bg-(--md-sys-color-secondary-container) px-2 text-[11px] font-medium text-(--md-sys-color-on-secondary-container)"
        >
          最常用
        </span>
      </div>
    </td>
    <td class="whitespace-nowrap">
      <div class="inline-flex items-center gap-2">
        <span
          class="inline-block size-2 shrink-0 rounded-full"
          :style="{ background: harnessColor }"
          aria-hidden="true"
        />
        <span class="max-w-[160px] truncate text-foreground" :title="row.harness">
          {{ row.harness }}
        </span>
      </div>
    </td>
    <td
      class="is-num whitespace-nowrap"
      :title="`${formatExactNumber(row.totalTokens)} Token（占 ${formatPercent(row.tokenShare)}）`"
    >
      <div v-if="shareMetric === 'tokens'" class="inline-flex items-center justify-end gap-2">
        <ProgressMeter
          class="w-14 shrink-0"
          :value="row.tokenShare"
          :label="`${row.model} (${row.harness}) Token 占比 ${formatPercent(row.tokenShare)}`"
        />
        <span class="inline-flex items-baseline justify-end gap-1.5">
          <span
            :class="[
              'ds-num min-w-[52px] text-right',
              sortKey === 'tokens' ? 'font-medium text-foreground' : 'text-foreground',
            ]"
          >
            {{ formatCompactTokens(row.totalTokens) }}
          </span>
          <span class="ds-micro ds-num w-11 text-right text-muted-foreground">
            {{ formatPercent(row.tokenShare) }}
          </span>
        </span>
      </div>
      <span v-else :class="sortKey === 'tokens' ? 'font-medium text-foreground' : 'text-foreground'">
        {{ formatCompactTokens(row.totalTokens) }}
      </span>
    </td>
    <td
      class="is-num whitespace-nowrap"
      :title="
        row.cacheSavingsUsd > 0
          ? `${formatExactUsd(row.estimatedCostUsd)} USD（占 ${formatPercent(row.costShare)} · 缓存节省 ${formatExactUsd(row.cacheSavingsUsd)}）`
          : `${formatExactUsd(row.estimatedCostUsd)} USD（占 ${formatPercent(row.costShare)}）`
      "
    >
      <div v-if="shareMetric === 'cost'" class="inline-flex items-center justify-end gap-2">
        <ProgressMeter
          class="w-14 shrink-0"
          :value="row.costShare"
          :label="`${row.model} (${row.harness}) 预估额度占比 ${formatPercent(row.costShare)}`"
        />
        <span class="inline-flex items-baseline justify-end gap-1.5">
          <span
            :class="[
              'ds-num min-w-[56px] text-right',
              sortKey === 'cost' ? 'font-medium text-foreground' : 'text-foreground',
            ]"
          >
            {{ formatUsd(row.estimatedCostUsd) }}
          </span>
          <span class="ds-micro ds-num w-11 text-right text-muted-foreground">
            {{ formatPercent(row.costShare) }}
          </span>
        </span>
      </div>
      <span v-else :class="sortKey === 'cost' ? 'font-medium text-foreground' : 'text-foreground'">
        {{ formatUsd(row.estimatedCostUsd) }}
      </span>
    </td>
    <td
      :class="[
        'is-num whitespace-nowrap',
        sortKey === 'cacheHitRate' ? 'font-medium text-foreground' : 'text-muted-foreground',
      ]"
      :title="
        row.inputTokens + row.cacheReadTokens > 0
          ? `缓存读取 ${formatExactNumber(row.cacheReadTokens)} / 总输入 ${formatExactNumber(row.inputTokens + row.cacheReadTokens)} Token`
          : '无缓存读取记录'
      "
    >
      {{ row.inputTokens + row.cacheReadTokens > 0 ? formatPercent(row.cacheHitRate) : '—' }}
    </td>
    <td
      :class="[
        'is-num whitespace-nowrap',
        sortKey === 'speed' ? 'font-medium text-foreground' : 'text-muted-foreground',
      ]"
      :title="
        row.avgLatencyMs !== null
          ? `请求均耗 ${formatDurationMs(row.avgLatencyMs)}${row.avgTtftMs !== null ? ` · TTFT ${formatDurationMs(row.avgTtftMs)}` : ''}`
          : undefined
      "
    >
      {{ formatTokensPerSec(row.outputTokensPerSec) }}
    </td>
    <td
      :class="[
        'is-num whitespace-nowrap',
        sortKey === 'turnDuration' ? 'font-medium text-foreground' : 'text-muted-foreground',
      ]"
      :title="row.totalDurationMs > 0 ? `累计耗时 ${formatAgentDurationMs(row.totalDurationMs)}` : undefined"
    >
      {{ formatDurationMs(row.avgTurnDurationMs) }}
    </td>
    <td
      class="is-num whitespace-nowrap text-muted-foreground"
      :title="`${formatExactNumber(row.turnCount)} 轮 · ${formatExactNumber(row.requestCount)} 次请求`"
    >
      {{ formatCompactTokens(row.turnCount) }} 轮 / {{ formatCompactTokens(row.requestCount) }} 次
    </td>
  </tr>
</template>
