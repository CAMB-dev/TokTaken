<script setup lang="ts">
import type {
  OrganizationLeaderboardRange,
  OrganizationLeaderboardSortBy,
} from '@toktaken/shared'
import type { OrganizationLeaderboardTab } from '~/lib/organization-rankings-page'
import { computed } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useOrganizationLeaderboardQuery } from '~/composables/queries/useOrganizationLeaderboardQuery'
import {
  ORGANIZATION_LEADERBOARD_RANGE_OPTIONS,
  parseOrganizationLeaderboardRange,
  parseOrganizationLeaderboardSortBy,
  parseOrganizationLeaderboardTab,
} from '~/lib/organization-rankings-page'

const props = defineProps<{
  organizationId: number
  organizationName: string
}>()

const route = useRoute()
const router = useRouter()

const range = computed<OrganizationLeaderboardRange>({
  get: () => parseOrganizationLeaderboardRange(route.query.range),
  set: (nextRange) => {
    router.replace({
      query: { ...route.query, range: nextRange === 'last_7d' ? undefined : nextRange },
    })
  },
})

const sortBy = computed<OrganizationLeaderboardSortBy>({
  get: () => parseOrganizationLeaderboardSortBy(route.query.sortBy),
  set: (nextSort) => {
    router.replace({
      query: { ...route.query, sortBy: nextSort === 'tokens' ? undefined : nextSort },
    })
  },
})

const activeTab = computed<OrganizationLeaderboardTab>({
  get: () => parseOrganizationLeaderboardTab(route.query.tab),
  set: (nextTab) => {
    router.replace({
      query: { ...route.query, tab: nextTab === 'members' ? undefined : nextTab },
    })
  },
})

const { user } = useAuthSessionQuery()
const {
  leaderboard,
  isInitialLoading,
  isFetching,
  isLoadFailed,
  errorMessage,
  refetch,
} = useOrganizationLeaderboardQuery(() => props.organizationId, range, sortBy)
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="组织排行榜"
      :description="`${organizationName} 内部成员、模型与 Harness 工具用量排行，仅对组织成员可见。`"
    >
      <template #actions>
        <MenuSelect
          v-model="range"
          label="统计周期"
          :options="ORGANIZATION_LEADERBOARD_RANGE_OPTIONS"
        />

        <button
          type="button"
          class="ds-btn ds-btn--icon"
          aria-label="刷新组织排行榜"
          title="刷新组织排行榜"
          :disabled="isFetching"
          @click="refetch()"
        >
          <GoogleIcon
            name="refresh"
            :size="20"
            :class="isFetching ? 'animate-spin' : ''"
          />
        </button>
      </template>
    </PageHeader>

    <div
      v-if="isInitialLoading"
      class="space-y-5"
      aria-busy="true"
      aria-label="正在加载组织排行榜"
    >
      <div
        class="grid grid-cols-1 gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
      >
        <div v-for="idx in 4" :key="idx" class="ds-skeleton h-[132px] rounded-[16px]" />
      </div>
      <div class="ds-skeleton h-[380px] rounded-[16px]" />
    </div>

    <AnalyticsLoadError
      v-else-if="isLoadFailed"
      :message="errorMessage ?? '无法加载组织排行榜数据'"
      @retry="refetch()"
    />

    <template v-else-if="leaderboard">
      <OrganizationLeaderboardKpiGrid
        :summary="leaderboard.summary"
        :viewer-entry="leaderboard.viewerEntry"
        :sort-by="sortBy"
      />

      <EmptyState
        v-if="leaderboard.members.length === 0"
        icon="leaderboard"
        title="当前周期暂无成员用量记录"
        description="所选周期内组织成员尚未产生可统计的模型调用记录，切换更长时间范围或等待设备上报后查看。"
      />

      <OrganizationLeaderboardTableCard
        v-else
        v-model:tab="activeTab"
        v-model:sort-by="sortBy"
        :summary="leaderboard.summary"
        :members="leaderboard.members"
        :model-rankings="leaderboard.modelRankings"
        :harness-rankings="leaderboard.harnessRankings"
        :model-time-series="leaderboard.modelTimeSeries"
        :harness-time-series="leaderboard.harnessTimeSeries"
        :current-user-id="user?.id ?? null"
        :is-fetching="isFetching"
      />
    </template>
  </div>
</template>
