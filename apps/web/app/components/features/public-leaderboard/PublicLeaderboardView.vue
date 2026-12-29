<script setup lang="ts">
import type { PublicLeaderboardRange, PublicLeaderboardSortBy } from '@toktaken/shared'
import { computed } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { usePublicLeaderboardQuery } from '~/composables/queries/usePublicLeaderboardQuery'
import { useSettingsDialog } from '~/composables/shared/useSettingsDialog'
import {
  parsePublicLeaderboardRange,
  parsePublicLeaderboardSortBy,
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

const { isAuthenticated, user } = useAuthSessionQuery()
const {
  isOpen: settingsDialogOpen,
  activeTab: settingsActiveTab,
  openSettingsDialog,
} = useSettingsDialog()
const {
  leaderboard,
  isInitialLoading,
  isFetching,
  isLoadFailed,
  errorMessage,
  refetch,
} = usePublicLeaderboardQuery(range, sortBy)

const currentUserSlug = computed(() => user.value?.personalSlug ?? null)

const viewerEntry = computed(() => {
  const slug = currentUserSlug.value?.toLowerCase()
  if (!slug || !leaderboard.value) return null
  return leaderboard.value.entries.find((item) => item.personalSlug.toLowerCase() === slug) ?? null
})

useHead({
  title: '公开排行榜 — TokTaken',
})
</script>

<template>
  <div class="relative isolate min-h-dvh bg-background text-foreground">
    <PublicHeroBackdrop variant="leaderboard" />

    <PublicProfileHeader
      :is-authenticated="isAuthenticated"
      active-section="leaderboard"
    />

    <main class="relative z-10 mx-auto w-full max-w-[1040px] px-4 pb-6 sm:px-6">
      <PublicLeaderboardHero :summary="leaderboard?.summary ?? null" />

      <div class="space-y-5">
        <PublicLeaderboardBanner
          :user="user"
          :viewer-entry="viewerEntry"
          :sort-by="sortBy"
          @open-settings="openSettingsDialog('public-profile')"
        />

        <PublicLeaderboardToolbar
          v-model:range="range"
          v-model:sort-by="sortBy"
          :is-fetching="isFetching"
        />

        <PublicLeaderboardSkeleton v-if="isInitialLoading" />

        <AnalyticsLoadError
          v-else-if="isLoadFailed"
          :message="errorMessage"
          @retry="refetch()"
        />

        <PublicLeaderboardEmpty
          v-else-if="leaderboard && leaderboard.entries.length === 0"
          :is-authenticated="isAuthenticated"
          :is-user-public="Boolean(user?.isPublic)"
          @open-settings="openSettingsDialog('public-profile')"
        />

        <template v-else-if="leaderboard">
          <PublicLeaderboardPodium
            :entries="leaderboard.entries"
            :sort-by="sortBy"
            :current-user-slug="currentUserSlug"
          />

          <PublicLeaderboardTable
            :entries="leaderboard.entries"
            :sort-by="sortBy"
            :current-user-slug="currentUserSlug"
            :is-fetching="isFetching"
          />
        </template>
      </div>
    </main>

    <PublicLeaderboardFooter class="relative z-10" />

    <SettingsDialog
      v-if="isAuthenticated"
      v-model:open="settingsDialogOpen"
      v-model:active-tab="settingsActiveTab"
    />
    <OwnSharePosterDialog v-if="isAuthenticated" />
  </div>
</template>
