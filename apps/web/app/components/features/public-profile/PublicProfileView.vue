<script setup lang="ts">
import type { PublicProfileRange } from '@toktaken/shared'
import { computed, ref } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { usePublicProfileQuery } from '~/composables/queries/usePublicProfileQuery'
import { usePublicProfileDialog } from '~/composables/shared/usePublicProfileDialog'

const props = defineProps<{
  slug: string
}>()

const range = ref<PublicProfileRange>('last_30d')

const { isAuthenticated, user } = useAuthSessionQuery()
const { isOpen: settingsDialogOpen, openPublicProfileDialog } = usePublicProfileDialog()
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
  <div class="min-h-dvh bg-background text-foreground">
    <PublicProfileHeader
      :is-authenticated="isAuthenticated"
      :is-owner="isOwner"
      @open-settings="openPublicProfileDialog()"
    />

    <main class="mx-auto w-full max-w-[1040px] px-4 pb-6 sm:px-6">
      <PublicProfileSkeleton v-if="isInitialLoading" />

      <PublicProfileNotFound
        v-else-if="isNotFound"
        :is-owner="isOwner"
        @open-settings="openPublicProfileDialog()"
      />

      <AnalyticsLoadError
        v-else-if="isLoadFailed"
        class="my-12"
        :message="errorMessage ?? '无法加载公开主页数据'"
        @retry="refetch()"
      />

      <div v-else-if="profileData" class="space-y-5">
        <PublicProfileHero
          v-model:range="range"
          :profile="profileData.profile"
          :summary="profileData.summary"
          :heatmap-summary="profileData.heatmap.summary"
          :top-model="profileData.topModel"
          :is-fetching="isFetching"
        />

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
      </div>
    </main>

    <PublicProfileFooter v-if="profileData" />

    <PublicProfileShareDialog v-if="isOwner" v-model:open="settingsDialogOpen" />
  </div>
</template>
