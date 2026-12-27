<script setup lang="ts">
import type {
  OrganizationLeaderboardMemberEntry,
  OrganizationLeaderboardSortBy,
} from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatOrgLeaderboardMetricValue,
  formatOrgRoleBadge,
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
import { toneForId } from '~/lib/tones'

const props = defineProps<{
  entries: OrganizationLeaderboardMemberEntry[]
  sortBy: OrganizationLeaderboardSortBy
  currentUserId?: number | null
}>()

const maxMetricValue = computed(() =>
  props.entries.reduce(
    (max, item) => Math.max(max, readOrgLeaderboardMetricValue(item, props.sortBy)),
    0
  )
)

function barWidthPercent(entry: OrganizationLeaderboardMemberEntry): string {
  const val = readOrgLeaderboardMetricValue(entry, props.sortBy)
  if (val <= 0) return '0%'
  if (props.sortBy === 'cacheHitRate') return `${Math.max(4, Math.min(100, val * 100))}%`
  if (maxMetricValue.value <= 0) return '0%'
  return `${Math.max(4, Math.min(100, (val / maxMetricValue.value) * 100))}%`
}

function activeShareText(entry: OrganizationLeaderboardMemberEntry): string | null {
  if (props.sortBy === 'tokens') return formatPercent(entry.tokenShare)
  if (props.sortBy === 'cost') return formatPercent(entry.costShare)
  return null
}

function isViewer(userId: number): boolean {
  return Boolean(props.currentUserId && props.currentUserId === userId)
}
</script>

<template>
  <table class="ds-table ds-table--dense w-full min-w-[920px] [&_thead_th]:border-b-0">
    <thead>
      <tr>
        <th class="w-16 text-center">#</th>
        <th>成员</th>
        <th class="is-num min-w-[210px]">{{ orgLeaderboardSortLabel(sortBy) }}</th>
        <th v-if="sortBy !== 'tokens'" class="is-num">总 Token</th>
        <th v-if="sortBy !== 'cost'" class="is-num">预估金额</th>
        <th v-if="sortBy !== 'turns'" class="is-num">对话轮次</th>
        <th v-if="sortBy !== 'cacheHitRate'" class="is-num">缓存命中</th>
        <th v-if="sortBy !== 'reasoningTokens'" class="is-num">思考占比</th>
        <th>主力模型</th>
        <th>主力工具</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in entries"
        :key="row.userId"
        :class="[
          'transition-colors hover:bg-(--md-sys-color-surface-container-low)',
          isViewer(row.userId) ? 'bg-(--md-sys-color-secondary-container)/25' : '',
        ]"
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
          <div class="flex min-w-0 items-center gap-3 py-1">
            <EntityAvatar
              size="md"
              :name="row.displayName"
              :initials="row.initials"
              :src="row.avatarUrl"
              :tone="toneForId(row.userId)"
            />
            <div class="flex min-w-0 items-center gap-1.5">
              <span class="ds-title-s max-w-[180px] truncate text-foreground" :title="row.displayName">
                {{ row.displayName }}
              </span>
              <span
                v-if="isViewer(row.userId)"
                class="shrink-0 rounded-full bg-(--md-sys-color-secondary-container) px-1.5 py-0.5 text-[11px] font-medium text-(--md-sys-color-on-secondary-container)"
              >
                我
              </span>
              <span
                v-if="formatOrgRoleBadge(row.role)"
                class="shrink-0 rounded-full bg-(--md-sys-color-surface-container-high) px-1.5 py-0.5 text-[11px] text-muted-foreground"
              >
                {{ formatOrgRoleBadge(row.role) }}
              </span>
            </div>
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

        <td
          v-if="sortBy !== 'tokens'"
          class="is-num ds-num"
          :title="`${formatExactNumber(row.totalTokens)} Token`"
        >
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
        <td class="max-w-[200px] truncate text-[13px] text-foreground" :title="row.topModel ?? undefined">
          {{ row.topModel ?? '—' }}
        </td>
        <td
          class="max-w-[160px] truncate text-[13px] text-muted-foreground"
          :title="row.topHarness ?? undefined"
        >
          {{ row.topHarness ?? '—' }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
