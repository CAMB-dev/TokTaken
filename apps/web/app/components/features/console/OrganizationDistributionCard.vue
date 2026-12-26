<script setup lang="ts">
import type { OverviewRankingSortBy, OverviewTrendRange } from '@toktaken/shared'
import { computed, ref } from 'vue'
import { useOverviewRankingsQuery } from '~/composables/queries/useOverviewRankingsQuery'
import { getTrendRangeMeta, OVERVIEW_TREND_RANGE_GROUPS } from '~/lib/overview-charts'
import { buildOverviewRankingRows } from '~/lib/overview-rankings'

export type OrganizationDistributionDimension = 'models' | 'harnesses'

const DIMENSION_META: Readonly<
  Record<
    OrganizationDistributionDimension,
    { title: string; icon: string; emptyNoun: string }
  >
> = {
  models: {
    title: '模型排行',
    icon: 'psychology',
    emptyNoun: '模型',
  },
  harnesses: {
    title: 'Harness 排行',
    icon: 'hub',
    emptyNoun: 'Harness',
  },
}

const props = defineProps<{
  organizationId: number
  dimension: OrganizationDistributionDimension
}>()

const range = defineModel<OverviewTrendRange>('range', { default: 'today' })
const sortBy = ref<OverviewRankingSortBy>('tokens')

const { rankings, isInitialLoading, isFetching, isLoadFailed, refetch } =
  useOverviewRankingsQuery({
    scope: 'organization',
    organizationId: () => props.organizationId,
    range,
  })

const meta = computed(() => DIMENSION_META[props.dimension])

const rangeLabel = computed(
  () => getTrendRangeMeta(rankings.value?.range ?? range.value).label
)

const activeItems = computed(() =>
  props.dimension === 'harnesses'
    ? (rankings.value?.harnesses ?? [])
    : (rankings.value?.models ?? [])
)

const rows = computed(() =>
  buildOverviewRankingRows(activeItems.value, rankings.value?.totals, sortBy.value)
)

const emptyText = computed(() => `${rangeLabel.value}暂无${meta.value.emptyNoun}用量数据`)
</script>

<template>
  <section
    class="ds-card ds-card--pad-with-footer flex flex-col overflow-hidden pt-[18px]"
    :aria-label="meta.title"
  >
    <header class="flex shrink-0 items-center justify-between gap-3">
      <div class="ds-card__head min-w-0">
        <span class="ds-card__icon"><GoogleIcon :name="meta.icon" :size="20" /></span>
        <h2 class="ds-card__title truncate">{{ meta.title }}</h2>
      </div>

      <OverviewRankingSortToggle v-model="sortBy" :label="`${meta.title}排序方式`" />
    </header>

    <div class="mt-4 flex min-h-0 flex-1 flex-col">
      <div
        v-if="isInitialLoading && activeItems.length === 0"
        class="space-y-4 py-1"
        aria-busy="true"
        :aria-label="`正在加载${meta.title}`"
      >
        <div v-for="index in 4" :key="index" class="space-y-2">
          <div class="flex items-center justify-between gap-3">
            <div :class="['ds-skeleton', index === 1 ? 'h-6 w-36' : 'h-4 w-28']" />
            <div class="ds-skeleton h-4 w-20" />
          </div>
          <div class="ds-skeleton h-1.5 w-full rounded-full" />
        </div>
      </div>

      <div
        v-else-if="isLoadFailed && activeItems.length === 0"
        class="flex min-h-[160px] flex-1 flex-col items-center justify-center gap-2.5 text-center"
        role="alert"
      >
        <GoogleIcon name="cloud_off" :size="24" class="text-muted-foreground" />
        <p class="ds-caption">无法加载排行数据</p>
        <button type="button" class="ds-btn ds-btn--tonal ds-btn--sm" @click="refetch()">
          重试
        </button>
      </div>

      <div
        v-else-if="rows.length === 0"
        class="flex min-h-[160px] flex-1 items-center justify-center text-center"
      >
        <span class="ds-micro text-muted-foreground">{{ emptyText }}</span>
      </div>

      <div v-else class="min-h-0 flex-1 overflow-y-auto">
        <OverviewRankingList :rows="rows" :is-fetching="isFetching" uppercase-top-label />
      </div>
    </div>

    <footer class="mt-auto flex min-h-10 shrink-0 items-center justify-between gap-2 pt-4">
      <MenuSelect
        v-model="range"
        label="统计周期"
        :groups="OVERVIEW_TREND_RANGE_GROUPS"
        align="start"
        trigger-variant="plain"
      />
    </footer>
  </section>
</template>
