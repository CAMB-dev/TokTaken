<script setup lang="ts">
import type { PublicLeaderboardEntry, PublicLeaderboardSortBy } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatLeaderboardMetricValue,
  leaderboardSortLabel,
  PUBLIC_LEADERBOARD_SORT_OPTIONS,
  readLeaderboardMetricValue,
} from '~/lib/public-leaderboard'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

const sortBy = defineModel<PublicLeaderboardSortBy>('sortBy', { required: true })

const props = defineProps<{
  entries: PublicLeaderboardEntry[]
  currentUserSlug?: string | null
  isFetching?: boolean
}>()

const maxMetricValue = computed(() =>
  props.entries.reduce((max, item) => Math.max(max, readLeaderboardMetricValue(item, sortBy.value)), 0)
)

function barWidthPercent(entry: PublicLeaderboardEntry): string {
  const val = readLeaderboardMetricValue(entry, sortBy.value)
  if (val <= 0) return '0%'
  if (sortBy.value === 'cacheHitRate') return `${Math.max(4, Math.min(100, val * 100))}%`
  if (maxMetricValue.value <= 0) return '0%'
  return `${Math.max(4, Math.min(100, (val / maxMetricValue.value) * 100))}%`
}

function isViewer(slug: string): boolean {
  return Boolean(props.currentUserSlug && props.currentUserSlug.toLowerCase() === slug.toLowerCase())
}

function rankBadgeClass(rank: number): string {
  if (rank === 1) return 'bg-(--ds-tone-yellow) text-(--ds-on-tone-yellow) font-medium'
  if (rank === 2) return 'bg-(--md-sys-color-surface-container-high) text-foreground font-medium'
  if (rank === 3) return 'bg-(--ds-tone-orange) text-(--ds-on-tone-orange) font-medium'
  return 'text-muted-foreground'
}
</script>

<template>
  <SectionPanel title="开发者排行" flush>
    <template #actions>
      <div class="flex flex-wrap items-center gap-2">
        <div
          class="inline-flex flex-wrap items-center rounded-full bg-(--md-sys-color-surface-container-low) p-0.5"
          role="group"
          aria-label="排行指标切换"
        >
          <button
            v-for="opt in PUBLIC_LEADERBOARD_SORT_OPTIONS"
            :key="opt.value"
            type="button"
            :aria-pressed="sortBy === opt.value"
            :class="[
              'inline-flex h-7 items-center rounded-full px-3 text-[12px] transition-colors',
              sortBy === opt.value
                ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
                : 'text-muted-foreground hover:text-foreground',
            ]"
            @click="sortBy = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>

        <InfoPopover align="end">
          <button
            type="button"
            class="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-(--md-sys-color-surface-container-high) hover:text-foreground"
            aria-label="排行榜统计口径说明"
            title="统计口径说明"
          >
            <GoogleIcon name="info" :size="18" />
          </button>
          <template #content>
            <p class="ds-micro leading-relaxed text-muted-foreground">
              仅统计主动开启「公开个人主页」且当期有用量上报的账号，关闭公开后将立即移出；不展示费用、联系方式、设备或项目名。缓存命中率榜优先排布有效输入达 50K Token 以上的开发者。
            </p>
          </template>
        </InfoPopover>
      </div>
    </template>

    <div :class="isFetching ? 'opacity-75 transition-opacity duration-150' : 'transition-opacity duration-150'">
      <table class="ds-table ds-table--dense w-full min-w-[820px]">
        <thead>
          <tr>
            <th class="w-16 text-center">#</th>
            <th>开发者</th>
            <th class="is-num min-w-[210px]">{{ leaderboardSortLabel(sortBy) }}</th>
            <th v-if="sortBy !== 'tokens'" class="is-num">总 Token</th>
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
            :key="row.personalSlug"
            :class="[
              'transition-colors hover:bg-(--md-sys-color-surface-container-low)',
              isViewer(row.personalSlug) ? 'bg-(--md-sys-color-secondary-container)/25' : '',
            ]"
          >
            <td class="text-center">
              <span
                :class="[
                  'ds-num inline-flex size-7 items-center justify-center rounded-full text-[13px]',
                  rankBadgeClass(row.rank),
                ]"
              >
                {{ row.rank }}
              </span>
            </td>

            <td>
              <NuxtLink :to="`/u/${row.personalSlug}`" class="group flex min-w-0 items-center gap-3 py-1">
                <EntityAvatar
                  size="md"
                  :name="row.displayName"
                  :initials="row.initials"
                  :src="row.avatarUrl"
                />
                <div class="flex min-w-0 items-center gap-1.5">
                  <span class="ds-title-s truncate text-foreground group-hover:text-primary">
                    {{ row.displayName }}
                  </span>
                  <span
                    v-if="isViewer(row.personalSlug)"
                    class="shrink-0 rounded-full bg-(--md-sys-color-secondary-container) px-1.5 py-0.5 text-[11px] font-medium text-(--md-sys-color-on-secondary-container)"
                  >
                    我
                  </span>
                </div>
              </NuxtLink>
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
                  <span class="font-medium text-foreground">
                    {{ formatLeaderboardMetricValue(row, sortBy) }}
                  </span>
                  <span v-if="sortBy === 'tokens'" class="ds-micro text-muted-foreground">
                    {{ formatPercent(row.tokenShare) }}
                  </span>
                </div>
              </div>
            </td>

            <td v-if="sortBy !== 'tokens'" class="is-num ds-num">{{ formatCompactTokens(row.totalTokens) }}</td>
            <td v-if="sortBy !== 'turns'" class="is-num ds-num">{{ formatExactNumber(row.turnCount) }}</td>
            <td v-if="sortBy !== 'cacheHitRate'" class="is-num ds-num">{{ formatPercent(row.cacheHitRate) }}</td>
            <td v-if="sortBy !== 'reasoningTokens'" class="is-num ds-num">
              {{ row.outputTokens > 0 ? formatPercent(row.reasoningShare) : '—' }}
            </td>
            <td class="max-w-[200px] truncate text-[13px] text-foreground" :title="row.topModel ?? undefined">
              {{ row.topModel ?? '—' }}
            </td>
            <td class="max-w-[160px] truncate text-[13px] text-muted-foreground" :title="row.topHarness ?? undefined">
              {{ row.topHarness ?? '—' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </SectionPanel>
</template>
