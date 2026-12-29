<script setup lang="ts">
import type { PublicProfileRange } from '@toktaken/shared'
import { computed, ref, watch } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { usePublicProfileQuery } from '~/composables/queries/usePublicProfileQuery'
import { useSettingsDialog } from '~/composables/shared/useSettingsDialog'

const props = defineProps<{
  slug: string
}>()

const route = useRoute()
const router = useRouter()
const range = ref<PublicProfileRange>('last_30d')
const posterDialogOpen = ref(false)

const { isAuthenticated, user } = useAuthSessionQuery()
const {
  isOpen: settingsDialogOpen,
  activeTab: settingsActiveTab,
  openSettingsDialog,
} = useSettingsDialog()
const {
  profileData,
  isInitialLoading,
  isFetching,
  isNotFound,
  isLoadFailed,
  errorMessage,
  refetch,
} = usePublicProfileQuery(() => props.slug, range)

const isOwner = computed(() => {
  const userSlug = user.value?.personalSlug?.trim().toLowerCase()
  const pageSlug = props.slug.trim().toLowerCase()
  return Boolean(isAuthenticated.value && userSlug && userSlug === pageSlug)
})

const isFromPoster = computed(() => route.query.from === 'poster' || route.query.from === 'share')

watch(
  [() => route.query.poster, profileData],
  ([posterQuery, data]) => {
    if (posterQuery === '1' && data) {
      posterDialogOpen.value = true
      const { poster: _removed, ...restQuery } = route.query
      router.replace({ query: restQuery })
    }
  },
  { immediate: true }
)

const rangeLabel = computed(() => {
  if (range.value === 'last_7d') return '近 7 天'
  if (range.value === 'this_year') return '今年'
  return '近 30 天'
})

useHead(() => ({
  title: profileData.value
    ? `${profileData.value.profile.displayName} — TokTaken 公开主页`
    : '公开主页 — TokTaken',
}))
</script>

<template>
  <div class="relative isolate min-h-dvh bg-background text-foreground">
    <PublicHeroBackdrop v-if="profileData" variant="profile" />

    <PublicProfileHeader
      :is-authenticated="isAuthenticated"
      :referral-slug="profileData?.profile.personalSlug ?? slug"
    />

    <main class="relative z-10 mx-auto w-full max-w-[1040px] px-4 pb-6 sm:px-6">
      <PublicProfileSkeleton v-if="isInitialLoading" />

      <PublicProfileNotFound
        v-else-if="isNotFound"
        :is-owner="isOwner"
        @open-settings="openSettingsDialog('public-profile')"
      />

      <AnalyticsLoadError
        v-else-if="isLoadFailed"
        class="my-12"
        :message="errorMessage ?? '无法加载公开主页数据'"
        @retry="refetch()"
      />

      <div v-else-if="profileData" class="space-y-5">
        <PublicProfileHero
          :profile="profileData.profile"
          :summary="profileData.summary"
          :heatmap-summary="profileData.heatmap.summary"
          :top-model="profileData.topModel"
          @open-poster="posterDialogOpen = true"
        />

        <PublicProfileSignupCta
          v-if="!isAuthenticated && isFromPoster"
          variant="banner"
          :display-name="profileData.profile.displayName"
          :slug="profileData.profile.personalSlug"
        />

        <PublicProfileRangeBar v-model="range" :is-fetching="isFetching" />

        <PublicProfileKpiGrid
          :summary="profileData.summary"
          :heatmap-summary="profileData.heatmap.summary"
          :top-model="profileData.topModel"
          :top-harness="profileData.topHarness"
          :range-label="rangeLabel"
        />

        <PublicProfileHeatmapCard :heatmap="profileData.heatmap" />

        <PublicProfileTrendCard
          :points="profileData.trend"
          :range="profileData.range"
          :generated-at="profileData.generatedAt"
          :range-label="rangeLabel"
          :is-fetching="isFetching"
        />

        <PublicProfileStackGrid
          :summary="profileData.summary"
          :models="profileData.models"
          :harnesses="profileData.harnesses"
          :reasoning-efforts="profileData.reasoningEfforts"
        />

        <PublicProfileSignupCta
          v-if="!isAuthenticated"
          variant="card"
          :display-name="profileData.profile.displayName"
          :slug="profileData.profile.personalSlug"
        />
      </div>
    </main>

    <PublicProfileFooter v-if="profileData" class="relative z-10" />

    <PublicProfilePosterDialog
      v-if="profileData"
      v-model:open="posterDialogOpen"
      v-model:range="range"
      :data="profileData"
      :is-fetching="isFetching"
    />

    <SettingsDialog
      v-if="isOwner"
      v-model:open="settingsDialogOpen"
      v-model:active-tab="settingsActiveTab"
    />
    <OwnSharePosterDialog v-if="isOwner" />
  </div>
</template>
