<script setup lang="ts">
import type { AuthUserProfile, PublicLeaderboardEntry, PublicLeaderboardSortBy } from '@toktaken/shared'
import { computed } from 'vue'
import { formatLeaderboardMetricValue, leaderboardSortLabel } from '~/lib/public-leaderboard'

const props = defineProps<{
  user: AuthUserProfile | null
  viewerEntry: PublicLeaderboardEntry | null
  sortBy: PublicLeaderboardSortBy
}>()

const emit = defineEmits<{
  openSettings: []
}>()

const showOptInBanner = computed(() => Boolean(props.user && !props.user.isPublic))
const showStandingBanner = computed(() => Boolean(props.user?.isPublic && props.viewerEntry))
</script>

<template>
  <div
    v-if="showOptInBanner"
    class="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-card px-5 py-3.5"
  >
    <div class="flex min-w-0 items-center gap-3">
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container)"
      >
        <GoogleIcon name="public" :size="19" />
      </span>
      <div class="min-w-0">
        <p class="ds-title-s text-foreground">开启公开个人主页即可加入排行榜</p>
        <p class="ds-micro text-muted-foreground">
          仅展示汇总 Token、活跃度与模型偏好，始终隐藏费用、设备与项目信息。
        </p>
      </div>
    </div>

    <button type="button" class="ds-btn ds-btn--tonal ds-btn--sm" @click="emit('openSettings')">
      <GoogleIcon name="public" :size="16" />
      <span>开启公开主页</span>
    </button>
  </div>

  <div
    v-else-if="showStandingBanner && viewerEntry"
    class="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-(--md-sys-color-secondary-container)/55 px-5 py-3"
  >
    <div class="flex min-w-0 items-center gap-2.5 text-(--md-sys-color-on-secondary-container)">
      <GoogleIcon name="leaderboard" :size="19" :filled="true" />
      <p class="text-[14px]">
        你在当前榜单中位列
        <strong class="ds-num font-medium">第 #{{ viewerEntry.rank }} 名</strong>
        <span class="ds-micro ml-2 opacity-80">
          {{ leaderboardSortLabel(sortBy) }}：{{ formatLeaderboardMetricValue(viewerEntry, sortBy) }}
        </span>
      </p>
    </div>

    <NuxtLink
      :to="`/u/${viewerEntry.personalSlug}`"
      class="ds-btn ds-btn--text ds-btn--sm text-(--md-sys-color-on-secondary-container)"
    >
      <span>我的公开主页</span>
      <GoogleIcon name="chevron_right" :size="18" />
    </NuxtLink>
  </div>
</template>
