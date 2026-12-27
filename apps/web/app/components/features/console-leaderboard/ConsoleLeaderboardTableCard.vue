<script setup lang="ts">
import type {
  PublicLeaderboardDimensionEntry,
  PublicLeaderboardEntry,
  PublicLeaderboardSortBy,
  PublicLeaderboardStackedSeries,
  PublicLeaderboardSummary,
} from '@toktaken/shared'
import type { ConsoleLeaderboardTab } from '~/lib/public-leaderboard'
import { computed, nextTick, ref, watch } from 'vue'
import { PUBLIC_LEADERBOARD_SORT_OPTIONS } from '~/lib/public-leaderboard'
import { formatExactNumber } from '~/lib/telemetry-format'

const activeTab = defineModel<ConsoleLeaderboardTab>('tab', { required: true })
const sortBy = defineModel<PublicLeaderboardSortBy>('sortBy', { required: true })

const props = defineProps<{
  summary: PublicLeaderboardSummary
  entries: PublicLeaderboardEntry[]
  modelRankings: PublicLeaderboardDimensionEntry[]
  harnessRankings: PublicLeaderboardDimensionEntry[]
  modelTimeSeries: PublicLeaderboardStackedSeries
  harnessTimeSeries: PublicLeaderboardStackedSeries
  currentUserSlug?: string | null
  isFetching?: boolean
}>()

const hoveredKey = ref<string | null>(null)

watch(activeTab, () => {
  hoveredKey.value = null
})

const tabs = computed<ReadonlyArray<{ key: ConsoleLeaderboardTab; label: string; countText: string }>>(() => [
  {
    key: 'users',
    label: '用户排行',
    countText: `${formatExactNumber(props.summary.activeDeveloperCount)} 人`,
  },
  {
    key: 'models',
    label: '模型排行',
    countText: `${formatExactNumber(props.modelRankings.length)} 个模型`,
  },
  {
    key: 'harnesses',
    label: 'Harness 排行',
    countText: `${formatExactNumber(props.harnessRankings.length)} 个工具`,
  },
])

const activeDimension = computed<'model' | 'harness'>(() =>
  activeTab.value === 'harnesses' ? 'harness' : 'model'
)

const activeDimensionEntries = computed(() =>
  activeTab.value === 'harnesses' ? props.harnessRankings : props.modelRankings
)

const activeStackedSeries = computed(() =>
  activeTab.value === 'harnesses' ? props.harnessTimeSeries : props.modelTimeSeries
)

function onTabKeydown(event: KeyboardEvent, index: number) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const step = event.key === 'ArrowLeft' ? -1 : 1
  const next = tabs.value[(index + step + tabs.value.length) % tabs.value.length]
  if (!next) return
  activeTab.value = next.key
  const list = (event.currentTarget as HTMLElement | null)?.parentElement
  void nextTick(() => {
    list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus()
  })
}
</script>

<template>
  <section class="ds-card ds-mtc">
    <div class="ds-mtc__head items-center border-b border-(--md-sys-color-outline-variant)/60">
      <div class="ds-mtc__tabs" role="tablist" aria-label="排行榜维度切换">
        <button
          v-for="(tab, index) in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="ds-mtc__tab min-w-[128px] px-4 pt-4 pb-3.5"
          :class="{ 'is-active': tab.key === activeTab }"
          :aria-selected="tab.key === activeTab"
          :tabindex="tab.key === activeTab ? 0 : -1"
          @click="activeTab = tab.key"
          @keydown="onTabKeydown($event, index)"
        >
          <span class="ds-mtc__label">{{ tab.label }}</span>
          <span class="ds-micro ds-num mt-0.5 text-muted-foreground">{{ tab.countText }}</span>
        </button>

        <TabIndicator
          :active-key="activeTab"
          active-selector=".ds-mtc__tab.is-active"
          item-selector=".ds-mtc__tab"
          :inset="16"
        />
      </div>

      <div class="ds-mtc__actions flex-wrap py-2.5">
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
              仅统计主动开启「公开个人主页」且当期有用量上报的账号，关闭公开后将立即移出；不展示费用、联系方式、设备或项目名。缓存命中率榜优先排布有效输入达 50K Token 以上的对象。
            </p>
          </template>
        </InfoPopover>
      </div>
    </div>

    <div
      role="tabpanel"
      :class="isFetching ? 'opacity-75 transition-opacity duration-150' : 'transition-opacity duration-150'"
    >
      <template v-if="activeTab === 'users'">
        <div class="overflow-x-auto rounded-b-(--md-sys-shape-corner-large)">
          <ConsoleLeaderboardUserTable
            :entries="entries"
            :sort-by="sortBy"
            :current-user-slug="currentUserSlug"
          />
        </div>
      </template>

      <template v-else>
        <ConsoleLeaderboardStackedBarChart
          v-model:hovered-key="hoveredKey"
          :data="activeStackedSeries"
          :dimension="activeDimension"
          :sort-by="sortBy"
        />

        <div v-if="activeDimensionEntries.length > 0" class="overflow-x-auto rounded-b-(--md-sys-shape-corner-large)">
          <ConsoleLeaderboardDimensionTable
            v-model:hovered-key="hoveredKey"
            :entries="activeDimensionEntries"
            :series="activeStackedSeries.series"
            :dimension="activeDimension"
            :sort-by="sortBy"
          />
        </div>
        <div v-else class="px-6 py-10 text-center">
          <p class="ds-caption text-muted-foreground">当前周期暂无可展示的排行记录</p>
        </div>
      </template>
    </div>
  </section>
</template>
