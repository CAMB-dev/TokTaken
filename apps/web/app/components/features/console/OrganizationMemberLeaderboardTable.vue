<script setup lang="ts">
import type { OverviewRankingSortBy } from '@toktaken/shared'
import type { OrganizationLeaderboardRow } from '~/lib/organization-leaderboard'
import {
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatUsd,
} from '~/lib/telemetry-format'
import { toneForId } from '~/lib/tones'

defineProps<{
  rows: OrganizationLeaderboardRow[]
  sortBy: OverviewRankingSortBy
  isFetching?: boolean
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
  <div class="flex min-h-0 flex-col">
    <div
      class="-mx-6 min-h-0 max-h-[560px] flex-1 overflow-auto @min-[1100px]/page:max-h-none"
    >
      <table
        :class="[
          'ds-table ds-table--dense border-separate border-spacing-0 transition-opacity duration-150 [&_td]:px-6 [&_th]:px-6',
          isFetching && 'opacity-70',
        ]"
      >
        <thead>
          <tr>
            <th class="sticky top-0 z-10 w-12 bg-card !pr-2">
              <span class="inline-flex w-6 justify-center">#</span>
            </th>
            <th class="sticky top-0 z-10 w-full bg-card !pl-2">成员</th>
            <th class="is-num sticky top-0 z-10 bg-card">占比</th>
            <th class="is-num sticky top-0 z-10 bg-card">总 Token</th>
            <th class="is-num sticky top-0 z-10 bg-card">预估金额</th>
            <th class="is-num sticky top-0 z-10 bg-card">轮次</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row.key"
            :class="
              row.isCurrentUser &&
              'bg-(--md-sys-color-surface-container-low)/70 hover:bg-(--md-sys-color-surface-container-high)/70'
            "
          >
            <td class="!pr-2">
              <span :class="rankBadgeClass(row.rank)">{{ row.rank }}</span>
            </td>
            <td class="!pl-2">
              <div class="flex max-w-[220px] items-center gap-2.5 @min-[1600px]/page:max-w-[340px]">
                <EntityAvatar
                  :name="row.displayName"
                  :initials="row.initials"
                  :src="row.avatarUrl"
                  :tone="toneForId(row.userId)"
                />
                <span class="min-w-0 truncate font-medium text-foreground" :title="row.displayName">
                  {{ row.displayName }}
                </span>
                <span
                  v-if="row.isCurrentUser"
                  class="inline-flex h-5 shrink-0 items-center rounded-full bg-(--md-sys-color-secondary-container) px-2 text-[11px] font-medium text-(--md-sys-color-on-secondary-container)"
                >
                  我
                </span>
              </div>
            </td>
            <td class="is-num">
              <div class="inline-flex items-center gap-2">
                <ProgressMeter
                  class="w-20"
                  :value="row.share"
                  :label="`${row.displayName} 占比 ${row.formattedShare}`"
                />
                <span class="ds-num w-12 text-right text-xs text-muted-foreground">
                  {{ row.formattedShare }}
                </span>
              </div>
            </td>
            <td
              :class="[
                'is-num',
                sortBy === 'tokens' ? 'font-medium text-foreground' : 'text-muted-foreground',
              ]"
              :title="`${formatExactNumber(row.totalTokens)} Token`"
            >
              {{ formatCompactTokens(row.totalTokens) }}
            </td>
            <td
              :class="[
                'is-num',
                sortBy === 'cost' ? 'font-medium text-foreground' : 'text-muted-foreground',
              ]"
              :title="`${formatExactUsd(row.estimatedCostUsd)} USD`"
            >
              {{ formatUsd(row.estimatedCostUsd) }}
            </td>
            <td
              class="is-num text-muted-foreground"
              :title="`${formatExactNumber(row.turnCount)} 轮 · ${formatExactNumber(row.requestCount)} 次请求`"
            >
              {{ formatCompactTokens(row.turnCount) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
