<script setup lang="ts">
import type { OverviewRankingSortBy, OverviewTrendRange } from '@toktaken/shared'
import { computed } from 'vue'
import { useOverviewRankingsQuery } from '~/composables/queries/useOverviewRankingsQuery'
import { buildOrganizationLeaderboardRows } from '~/lib/organization-leaderboard'
import { getTrendRangeMeta, OVERVIEW_TREND_RANGE_GROUPS } from '~/lib/overview-charts'
import { formatExactNumber } from '~/lib/telemetry-format'

const props = defineProps<{
  organizationId: number
  organizationSlug?: string
  currentUserId?: number | null
}>()

const range = defineModel<OverviewTrendRange>('range', { default: 'today' })
const sortBy = defineModel<OverviewRankingSortBy>('sortBy', { default: 'tokens' })

const { rankings, isInitialLoading, isFetching, isLoadFailed, refetch } =
  useOverviewRankingsQuery({
    scope: 'organization',
    organizationId: () => props.organizationId,
    range,
  })

const rangeLabel = computed(
  () => getTrendRangeMeta(rankings.value?.range ?? range.value).label
)

const rows = computed(() =>
  buildOrganizationLeaderboardRows(
    rankings.value?.members ?? [],
    rankings.value?.totals,
    sortBy.value,
    props.currentUserId
  )
)

const analyticsTo = computed(() =>
  props.organizationSlug ? `/org/${props.organizationSlug}/analytics` : undefined
)
</script>

<template>
  <section
    class="ds-card ds-card--pad-with-footer flex flex-col overflow-hidden pt-[18px]"
    aria-label="用量排行榜"
  >
    <header class="flex shrink-0 items-center justify-between gap-3">
      <div class="ds-card__head min-w-0">
        <span class="ds-card__icon"><GoogleIcon name="groups" :size="20" /></span>
        <h2 class="ds-card__title truncate">用量排行榜</h2>
      </div>

      <OverviewRankingSortToggle v-model="sortBy" label="用量排行榜排序方式" />
    </header>

    <div class="mt-3 flex min-h-0 flex-1 flex-col">
      <div
        v-if="isInitialLoading"
        class="space-y-3 py-2"
        aria-busy="true"
        aria-label="正在加载用量排行榜"
      >
        <div v-for="index in 5" :key="index" class="flex items-center gap-3 py-1">
          <div class="ds-skeleton size-6 rounded-full" />
          <div class="ds-skeleton size-8 rounded-full" />
          <div class="ds-skeleton h-4 flex-1 max-w-40" />
          <div class="ds-skeleton ml-auto h-3 w-24" />
          <div class="ds-skeleton h-4 w-14" />
          <div class="ds-skeleton h-4 w-14" />
        </div>
      </div>

      <div
        v-else-if="isLoadFailed"
        class="flex min-h-[224px] flex-1 flex-col items-center justify-center gap-2.5 text-center"
        role="alert"
      >
        <GoogleIcon name="cloud_off" :size="24" class="text-muted-foreground" />
        <p class="ds-caption">无法加载成员排行数据</p>
        <button type="button" class="ds-btn ds-btn--tonal ds-btn--sm" @click="refetch()">
          重试
        </button>
      </div>

      <div
        v-else-if="rows.length === 0"
        class="flex min-h-[224px] flex-1 items-center justify-center text-center"
      >
        <span class="ds-micro text-muted-foreground">{{ rangeLabel }}暂无成员用量数据</span>
      </div>

      <OrganizationMemberLeaderboardTable
        v-else
        class="min-h-0 flex-1"
        :rows="rows"
        :sort-by="sortBy"
        :is-fetching="isFetching"
      />
    </div>

    <footer class="mt-auto flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 pt-4">
      <div class="flex items-center gap-3">
        <MenuSelect
          v-model="range"
          label="统计周期"
          :groups="OVERVIEW_TREND_RANGE_GROUPS"
          align="start"
          trigger-variant="plain"
        />
        <span v-if="rows.length > 0" class="ds-micro ds-num text-muted-foreground">
          活跃 {{ formatExactNumber(rows.length) }} 人
        </span>
      </div>

      <NuxtLink v-if="analyticsTo" :to="analyticsTo" class="ds-btn ds-btn--text ds-btn--sm">
        <span>查看 Token 统计</span>
        <GoogleIcon name="chevron_right" :size="18" />
      </NuxtLink>
    </footer>
  </section>
</template>
