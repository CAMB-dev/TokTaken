<script setup lang="ts">
import type {
  OverviewRankingItem,
  OverviewRankingSortBy,
  OverviewRankingsTotals,
  OverviewTrendRange,
} from '@toktaken/shared'
import { computed, ref } from 'vue'
import { OVERVIEW_TREND_RANGE_GROUPS } from '~/lib/overview-charts'
import { buildOverviewRankingRows } from '~/lib/overview-rankings'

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
  footerActionLabel?: string
  footerActionTo?: string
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

      <OverviewRankingSortToggle v-model="sortBy" :label="`${title}排序方式`" />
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

      <NuxtLink
        v-if="footerActionLabel && footerActionTo"
        :to="footerActionTo"
        class="ds-btn ds-btn--text ds-btn--sm -mr-3"
      >
        <span>{{ footerActionLabel }}</span>
        <GoogleIcon name="chevron_right" :size="18" />
      </NuxtLink>
    </footer>
  </section>
</template>
