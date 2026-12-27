<script setup lang="ts">
import type { PublicLeaderboardRange, PublicLeaderboardSortBy } from '@toktaken/shared'
import type { ConsoleLeaderboardTab } from '~/lib/public-leaderboard'
import { computed } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { usePublicLeaderboardQuery } from '~/composables/queries/usePublicLeaderboardQuery'
import { useSettingsDialog } from '~/composables/shared/useSettingsDialog'
import {
  parseConsoleLeaderboardTab,
  parsePublicLeaderboardRange,
  parsePublicLeaderboardSortBy,
  PUBLIC_LEADERBOARD_RANGE_OPTIONS,
} from '~/lib/public-leaderboard'

const route = useRoute()
const router = useRouter()

const range = computed<PublicLeaderboardRange>({
  get: () => parsePublicLeaderboardRange(route.query.range),
  set: (nextRange) => {
    router.replace({
      query: { ...route.query, range: nextRange === 'last_7d' ? undefined : nextRange },
    })
  },
})

const sortBy = computed<PublicLeaderboardSortBy>({
  get: () => parsePublicLeaderboardSortBy(route.query.sortBy),
  set: (nextSort) => {
    router.replace({
      query: { ...route.query, sortBy: nextSort === 'tokens' ? undefined : nextSort },
    })
  },
})

const activeTab = computed<ConsoleLeaderboardTab>({
  get: () => parseConsoleLeaderboardTab(route.query.tab),
  set: (nextTab) => {
    router.replace({
      query: { ...route.query, tab: nextTab === 'users' ? undefined : nextTab },
    })
  },
})

const { user } = useAuthSessionQuery()
const { openSettingsDialog } = useSettingsDialog()
const {
  leaderboard,
  isInitialLoading,
  isFetching,
  isLoadFailed,
  errorMessage,
  refetch,
} = usePublicLeaderboardQuery(range, sortBy)

const currentUserSlug = computed(() => user.value?.personalSlug ?? null)
const isUserPublic = computed(() => Boolean(user.value?.isPublic))

const viewerEntry = computed(() => {
  const slug = currentUserSlug.value?.toLowerCase()
  if (!slug || !leaderboard.value) return null
  return leaderboard.value.entries.find((item) => item.personalSlug.toLowerCase() === slug) ?? null
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="公开排行榜"
      description="全站已开启公开个人主页的开发者汇总排行，不受当前个人或组织视图限制。"
    >
      <template #actions>
        <MenuSelect
          v-model="range"
          label="统计周期"
          :options="PUBLIC_LEADERBOARD_RANGE_OPTIONS"
        />

        <button
          type="button"
          class="ds-btn ds-btn--icon"
          aria-label="刷新排行榜"
          title="刷新排行榜"
          :disabled="isFetching"
          @click="refetch()"
        >
          <GoogleIcon
            name="refresh"
            :size="20"
            :class="isFetching ? 'animate-spin' : ''"
          />
        </button>

        <NuxtLink
          to="/leaderboard"
          class="ds-btn ds-btn--icon"
          aria-label="打开独立公开版排行榜"
          title="打开独立公开版排行榜"
        >
          <GoogleIcon name="open_in_new" :size="20" />
        </NuxtLink>

        <NuxtLink
          v-if="isUserPublic && currentUserSlug"
          :to="`/u/${currentUserSlug}`"
          class="ds-btn ds-btn--tonal ds-btn--sm"
        >
          <GoogleIcon name="public" :size="18" />
          <span>我的公开主页</span>
        </NuxtLink>

        <button
          v-else
          type="button"
          class="ds-btn ds-btn--tonal ds-btn--sm"
          @click="openSettingsDialog('public-profile')"
        >
          <GoogleIcon name="public" :size="18" />
          <span>开启公开主页</span>
        </button>
      </template>
    </PageHeader>

    <div v-if="isInitialLoading" class="space-y-5" aria-busy="true" aria-label="正在加载公开排行榜">
      <div class="grid grid-cols-1 gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4">
        <div v-for="idx in 4" :key="idx" class="ds-skeleton h-[132px] rounded-[16px]" />
      </div>
      <div class="ds-skeleton h-[380px] rounded-[16px]" />
    </div>

    <AnalyticsLoadError
      v-else-if="isLoadFailed"
      :message="errorMessage ?? '无法加载公开排行榜数据'"
      @retry="refetch()"
    />

    <template v-else-if="leaderboard">
      <ConsoleLeaderboardKpiGrid
        :summary="leaderboard.summary"
        :viewer-entry="viewerEntry"
        :is-user-public="isUserPublic"
        :sort-by="sortBy"
        @open-settings="openSettingsDialog('public-profile')"
      />

      <EmptyState
        v-if="leaderboard.entries.length === 0"
        icon="emoji_events"
        title="当前周期暂无上榜开发者"
        description="只有主动开启「公开个人主页」且在所选周期内有用量上报的账号会出现在此榜单。"
      >
        <template #actions>
          <button
            v-if="!isUserPublic"
            type="button"
            class="ds-btn ds-btn--filled"
            @click="openSettingsDialog('public-profile')"
          >
            <GoogleIcon name="public" :size="18" />
            <span>开启公开主页</span>
          </button>
        </template>
      </EmptyState>

      <ConsoleLeaderboardTableCard
        v-else
        v-model:tab="activeTab"
        v-model:sort-by="sortBy"
        :summary="leaderboard.summary"
        :entries="leaderboard.entries"
        :model-rankings="leaderboard.modelRankings"
        :harness-rankings="leaderboard.harnessRankings"
        :model-time-series="leaderboard.modelTimeSeries"
        :harness-time-series="leaderboard.harnessTimeSeries"
        :current-user-slug="currentUserSlug"
        :is-fetching="isFetching"
      />
    </template>
  </div>
</template>
