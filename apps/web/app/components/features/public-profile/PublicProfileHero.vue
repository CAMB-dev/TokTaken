<script setup lang="ts">
import type {
  PublicProfileDimensionItem,
  PublicProfileHeatmapSummary,
  PublicProfileIdentity,
  PublicProfileSummary,
} from '@toktaken/shared'
import { useClipboard } from '@vueuse/core'
import { computed } from 'vue'

const props = defineProps<{
  profile: PublicProfileIdentity
  summary: PublicProfileSummary
  heatmapSummary: PublicProfileHeatmapSummary
  topModel: PublicProfileDimensionItem | null
}>()

const emit = defineEmits<{
  openPoster: []
}>()

const { copy, copied } = useClipboard({ copiedDuring: 2000 })

const streakDays = computed(() =>
  props.heatmapSummary.currentStreakDays >= 2 ? props.heatmapSummary.currentStreakDays : null
)

const fallbackHighlight = computed(() => (streakDays.value ? null : props.topModel?.label || null))

const memberSinceLabel = computed(() => {
  const date = new Date(props.profile.memberSince)
  return Number.isNaN(date.getTime()) ? null : `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`
})

function handleShareLink() {
  if (import.meta.client) copy(window.location.href)
}
</script>

<template>
  <section class="relative flex flex-col items-center pt-6 pb-4 text-center sm:pt-10 sm:pb-5">
    <PublicHeroBackdrop variant="profile" />

    <div class="relative z-10 flex w-full flex-col items-center">
      <PublicProfileHeroStage
        :profile="profile"
        :summary="summary"
        :heatmap-summary="heatmapSummary"
      />

      <h1 class="mt-4 max-w-full truncate text-[28px] font-normal leading-tight tracking-[-0.015em] text-foreground sm:text-[32px]">
        {{ profile.displayName }}
      </h1>

      <p
        v-if="memberSinceLabel || streakDays || fallbackHighlight"
        class="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[14px] text-muted-foreground"
      >
        <span v-if="memberSinceLabel">加入于 {{ memberSinceLabel }}</span>
        <span v-if="memberSinceLabel && (streakDays || fallbackHighlight)" aria-hidden="true">·</span>
        <span v-if="streakDays" class="inline-flex items-center gap-1 text-foreground/85">
          <GoogleIcon name="local_fire_department" :size="15" :filled="true" class="text-(--ds-series-2)" />
          <span class="ds-num">连续活跃 {{ streakDays }} 天</span>
        </span>
        <span v-else-if="fallbackHighlight" class="max-w-[240px] truncate text-foreground/85">
          主力模型 {{ fallbackHighlight }}
        </span>
      </p>

      <div class="mt-5 flex flex-wrap items-center justify-center gap-2.5" role="group" aria-label="分享主页">
        <button
          type="button"
          class="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-92 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          @click="emit('openPoster')"
        >
          <GoogleIcon name="qr_code_2" :size="16" />
          <span>生成分享图</span>
        </button>

        <button
          type="button"
          class="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-(--md-sys-color-outline-variant)/60 bg-card px-4 text-[13px] font-normal text-foreground transition-colors hover:bg-(--md-sys-color-surface-container-high) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          @click="handleShareLink"
        >
          <GoogleIcon :name="copied ? 'check' : 'share'" :size="16" />
          <span>{{ copied ? '已复制链接' : '复制链接' }}</span>
        </button>
      </div>
    </div>
  </section>
</template>
