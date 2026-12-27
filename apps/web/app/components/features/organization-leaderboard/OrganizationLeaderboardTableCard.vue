<script setup lang="ts">
import type {
  OrganizationLeaderboardDimensionEntry,
  OrganizationLeaderboardMemberEntry,
  OrganizationLeaderboardSortBy,
  OrganizationLeaderboardStackedSeries,
  OrganizationLeaderboardSummary,
} from '@toktaken/shared'
import type { OrganizationLeaderboardTab } from '~/lib/organization-rankings-page'
import { computed, nextTick, ref, watch } from 'vue'
import { ORGANIZATION_LEADERBOARD_SORT_OPTIONS } from '~/lib/organization-rankings-page'
import { formatExactNumber } from '~/lib/telemetry-format'

const activeTab = defineModel<OrganizationLeaderboardTab>('tab', { required: true })
const sortBy = defineModel<OrganizationLeaderboardSortBy>('sortBy', { required: true })

const props = defineProps<{
  summary: OrganizationLeaderboardSummary
  members: OrganizationLeaderboardMemberEntry[]
  modelRankings: OrganizationLeaderboardDimensionEntry[]
  harnessRankings: OrganizationLeaderboardDimensionEntry[]
  modelTimeSeries: OrganizationLeaderboardStackedSeries
  harnessTimeSeries: OrganizationLeaderboardStackedSeries
  currentUserId?: number | null
  isFetching?: boolean
}>()

const hoveredKey = ref<string | null>(null)

watch(activeTab, () => {
  hoveredKey.value = null
})

const tabs = computed<
  ReadonlyArray<{ key: OrganizationLeaderboardTab; label: string; countText: string }>
>(() => [
  {
    key: 'members',
    label: '成员排行',
    countText: `${formatExactNumber(props.summary.activeMemberCount)} 人`,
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
      <div class="ds-mtc__tabs" role="tablist" aria-label="组织排行榜维度切换">
        <button
          v-for="(tab, index) in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="ds-mtc__tab min-w-0 px-4 pt-4 pb-3.5"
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
            v-for="opt in ORGANIZATION_LEADERBOARD_SORT_OPTIONS"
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
            aria-label="组织排行榜统计口径说明"
            title="统计口径说明"
          >
            <GoogleIcon name="info" :size="18" />
          </button>
          <template #content>
            <p class="ds-micro leading-relaxed text-muted-foreground">
              仅限组织成员内部查看，暂不对外公开或分享。汇总本组织全体成员在所选周期内的模型调用与按官方单价估算的金额；缓存命中率榜优先排布有效输入达 50K Token 以上的对象。
            </p>
          </template>
        </InfoPopover>
      </div>
    </div>

    <div
      role="tabpanel"
      :class="
        isFetching
          ? 'opacity-75 transition-opacity duration-150'
          : 'transition-opacity duration-150'
      "
    >
      <template v-if="activeTab === 'members'">
        <div class="overflow-x-auto rounded-b-(--md-sys-shape-corner-large)">
          <OrganizationLeaderboardMemberTable
            :entries="members"
            :sort-by="sortBy"
            :current-user-id="currentUserId"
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

        <div
          v-if="activeDimensionEntries.length > 0"
          class="overflow-x-auto rounded-b-(--md-sys-shape-corner-large)"
        >
          <OrganizationLeaderboardDimensionTable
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
