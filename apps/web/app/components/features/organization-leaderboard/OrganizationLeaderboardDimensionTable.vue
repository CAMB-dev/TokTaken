<script setup lang="ts">
import type {
  OrganizationLeaderboardDimensionEntry,
  OrganizationLeaderboardSortBy,
} from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatOrgLeaderboardMetricValue,
  orgLeaderboardSortLabel,
  readOrgLeaderboardMetricValue,
} from '~/lib/organization-rankings-page'
import { leaderboardRankBadgeClass } from '~/lib/public-leaderboard'
import {
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatUsd,
} from '~/lib/telemetry-format'

const props = defineProps<{
  entries: OrganizationLeaderboardDimensionEntry[]
  dimension: 'model' | 'harness'
  sortBy: OrganizationLeaderboardSortBy
}>()

const maxMetricValue = computed(() =>
  props.entries.reduce(
    (max, item) => Math.max(max, readOrgLeaderboardMetricValue(item, props.sortBy)),
    0
  )
)

function barWidthPercent(entry: OrganizationLeaderboardDimensionEntry): string {
  const val = readOrgLeaderboardMetricValue(entry, props.sortBy)
  if (val <= 0) return '0%'
  if (props.sortBy === 'cacheHitRate') return `${Math.max(4, Math.min(100, val * 100))}%`
  if (maxMetricValue.value <= 0) return '0%'
  return `${Math.max(4, Math.min(100, (val / maxMetricValue.value) * 100))}%`
}

function activeShareText(entry: OrganizationLeaderboardDimensionEntry): string | null {
  if (props.sortBy === 'tokens') return formatPercent(entry.tokenShare)
  if (props.sortBy === 'cost') return formatPercent(entry.costShare)
  return null
}
</script>

<template>
  <table class="ds-table ds-table--dense w-full min-w-[920px] [&_thead_th]:border-b-0">
    <thead>
      <tr>
        <th class="w-16 text-center">#</th>
        <th>{{ dimension === 'model' ? '模型' : 'Harness 工具' }}</th>
        <th class="is-num min-w-[210px]">{{ orgLeaderboardSortLabel(sortBy) }}</th>
        <th v-if="sortBy !== 'tokens'" class="is-num">总 Token</th>
        <th v-if="sortBy !== 'cost'" class="is-num">预估金额</th>
        <th v-if="sortBy !== 'turns'" class="is-num">对话轮次</th>
        <th v-if="sortBy !== 'cacheHitRate'" class="is-num">缓存命中</th>
        <th v-if="sortBy !== 'reasoningTokens'" class="is-num">思考占比</th>
        <th class="is-num">使用成员</th>
        <th>{{ dimension === 'model' ? '常用工具' : '常用模型' }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in entries"
        :key="row.key"
        class="transition-colors hover:bg-(--md-sys-color-surface-container-low)"
      >
        <td class="text-center">
          <span
            :class="[
              'ds-num inline-flex size-7 items-center justify-center rounded-full text-[13px]',
              leaderboardRankBadgeClass(row.rank),
            ]"
          >
            {{ row.rank }}
          </span>
        </td>

        <td>
          <div class="flex min-w-0 items-center py-1">
            <span class="ds-title-s max-w-[260px] truncate text-foreground" :title="row.label">
              {{ row.label }}
            </span>
          </div>
        </td>

        <td class="is-num">
          <div class="flex items-center justify-end gap-3">
            <div
              class="hidden h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-(--md-sys-color-primary-container)/70 sm:block"
              aria-hidden="true"
            >
              <div class="h-full rounded-full bg-primary" :style="{ width: barWidthPercent(row) }" />
            </div>
            <div class="ds-num flex items-baseline gap-1.5">
              <span
                class="font-medium text-foreground"
                :title="sortBy === 'cost' ? `${formatExactUsd(row.estimatedCostUsd)} USD` : undefined"
              >
                {{ formatOrgLeaderboardMetricValue(row, sortBy) }}
              </span>
              <span v-if="activeShareText(row)" class="ds-micro text-muted-foreground">
                {{ activeShareText(row) }}
              </span>
            </div>
          </div>
        </td>

        <td v-if="sortBy !== 'tokens'" class="is-num ds-num">
          {{ formatCompactTokens(row.totalTokens) }}
        </td>
        <td
          v-if="sortBy !== 'cost'"
          class="is-num ds-num"
          :title="`${formatExactUsd(row.estimatedCostUsd)} USD`"
        >
          {{ formatUsd(row.estimatedCostUsd) }}
        </td>
        <td v-if="sortBy !== 'turns'" class="is-num ds-num">
          {{ formatExactNumber(row.turnCount) }}
        </td>
        <td v-if="sortBy !== 'cacheHitRate'" class="is-num ds-num">
          {{ formatPercent(row.cacheHitRate) }}
        </td>
        <td v-if="sortBy !== 'reasoningTokens'" class="is-num ds-num">
          {{ row.outputTokens > 0 ? formatPercent(row.reasoningShare) : '—' }}
        </td>
        <td class="is-num ds-num text-foreground">{{ formatExactNumber(row.memberCount) }} 人</td>
        <td
          class="max-w-[180px] truncate text-[13px] text-muted-foreground"
          :title="row.topCompanion ?? undefined"
        >
          {{ row.topCompanion ?? '—' }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
