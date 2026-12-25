<script setup lang="ts">
import type {
  OverviewRankingItem,
  OverviewRankingSortBy,
  OverviewRankingsTotals,
  OverviewTrendRange,
} from '@toktaken/shared'
import { computed, ref } from 'vue'
import { OVERVIEW_TREND_RANGE_GROUPS } from '~/lib/overview-charts'
import { buildOverviewRankingRows, OVERVIEW_RANKING_SORT_OPTIONS } from '~/lib/overview-rankings'

const props = defineProps<{
  title: string
  icon: string
  range: OverviewTrendRange
  items: OverviewRankingItem[]
  totals?: OverviewRankingsTotals
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  emptyText: string
  uppercaseTopLabel?: boolean
}>()

const emit = defineEmits<{
  'update:range': [range: OverviewTrendRange]
  retry: []
}>()

const sortBy = ref<OverviewRankingSortBy>('tokens')

const rows = computed(() => buildOverviewRankingRows(props.items, props.totals, sortBy.value))
</script>

<template>
  <section class="ds-card ds-card--pad-with-footer flex flex-col pt-[18px]" :aria-label="title">
    <header class="flex items-center justify-between gap-3">
      <div class="ds-card__head min-w-0">
        <span class="ds-card__icon"><GoogleIcon :name="icon" :size="20" /></span>
        <h2 class="ds-card__title truncate">{{ title }}</h2>
      </div>

      <div
        class="inline-flex shrink-0 items-center rounded-full bg-(--md-sys-color-surface-container) p-0.5"
        role="group"
        :aria-label="`${title}排序方式`"
      >
        <button
          v-for="option in OVERVIEW_RANKING_SORT_OPTIONS"
          :key="option.value"
          type="button"
          :aria-pressed="sortBy === option.value"
          :class="[
            'h-7 cursor-pointer rounded-full px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            sortBy === option.value
              ? 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="sortBy = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </header>

    <div class="mt-4 flex-1">
      <div
        v-if="isLoading && items.length === 0"
        class="space-y-4 py-1"
        aria-busy="true"
        :aria-label="`正在加载${title}`"
      >
        <div v-for="index in 5" :key="index" class="space-y-2">
          <div class="flex items-center justify-between gap-3">
            <div :class="['ds-skeleton', index === 1 ? 'h-6 w-36' : 'h-4 w-28']" />
            <div class="ds-skeleton h-4 w-20" />
          </div>
          <div class="ds-skeleton h-1.5 w-full rounded-full" />
        </div>
      </div>

      <div
        v-else-if="isError && items.length === 0"
        class="flex min-h-[224px] flex-col items-center justify-center gap-2.5 text-center"
        role="alert"
      >
        <GoogleIcon name="cloud_off" :size="24" class="text-muted-foreground" />
        <p class="ds-caption">无法加载排行数据</p>
        <button type="button" class="ds-btn ds-btn--tonal ds-btn--sm" @click="emit('retry')">
          重试
        </button>
      </div>

      <div
        v-else-if="rows.length === 0"
        class="flex min-h-[224px] items-center justify-center text-center"
      >
        <span class="ds-micro text-muted-foreground">{{ emptyText }}</span>
      </div>

      <OverviewRankingList
        v-else
        :rows="rows"
        :is-fetching="isFetching"
        :uppercase-top-label="uppercaseTopLabel"
      />
    </div>

    <footer class="mt-auto flex min-h-10 items-center justify-between gap-2 pt-4">
      <MenuSelect
        :model-value="range"
        label="统计周期"
        :groups="OVERVIEW_TREND_RANGE_GROUPS"
        align="start"
        trigger-variant="plain"
        @update:model-value="emit('update:range', $event)"
      />
    </footer>
  </section>
</template>
