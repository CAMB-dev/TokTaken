<script setup lang="ts">
import type {
  PublicProfileDimensionItem,
  PublicProfileHeatmapSummary,
  PublicProfileIdentity,
  PublicProfileRange,
  PublicProfileSummary,
} from '@toktaken/shared'
import { useClipboard } from '@vueuse/core'
import { computed } from 'vue'

const props = defineProps<{
  profile: PublicProfileIdentity
  summary: PublicProfileSummary
  heatmapSummary: PublicProfileHeatmapSummary
  topModel: PublicProfileDimensionItem | null
  range: PublicProfileRange
  isFetching?: boolean
}>()

const emit = defineEmits<{
  'update:range': [range: PublicProfileRange]
  openPoster: []
}>()

const { copy, copied } = useClipboard({ copiedDuring: 2000 })

const RANGE_OPTIONS: ReadonlyArray<{ value: PublicProfileRange; label: string }> = [
  { value: 'last_7d', label: '近 7 天' },
  { value: 'last_30d', label: '近 30 天' },
  { value: 'this_year', label: '今年' },
]

const highlightBadge = computed(() => {
  if (props.heatmapSummary.currentStreakDays >= 2) {
    return `连续活跃 ${props.heatmapSummary.currentStreakDays} 天`
  }
  return props.topModel?.label || '公开主页'
})

const memberSinceLabel = computed(() => {
  const date = new Date(props.profile.memberSince)
  return Number.isNaN(date.getTime()) ? null : `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`
})

function handleShareLink() {
  if (import.meta.client) copy(window.location.href)
}
</script>

<template>
  <section class="flex flex-col items-center pt-6 pb-8 text-center sm:pt-10 sm:pb-10">
    <PublicProfileHeroStage
      :profile="profile"
      :summary="summary"
      :heatmap-summary="heatmapSummary"
    />

    <span
      class="mt-3.5 inline-flex max-w-[260px] items-center truncate rounded-full border border-border/80 bg-card px-3.5 py-1 text-[12px] font-medium text-foreground"
    >
      {{ highlightBadge }}
    </span>

    <h1 class="mt-3 max-w-full truncate text-[28px] font-normal leading-tight tracking-[-0.015em] text-foreground sm:text-[32px]">
      {{ profile.displayName }}
    </h1>

    <p
      v-if="memberSinceLabel"
      class="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 text-[14px] text-muted-foreground"
    >
      <span>加入于 {{ memberSinceLabel }}</span>
    </p>

    <div class="mt-6 flex flex-wrap items-center justify-center gap-2" role="group" aria-label="统计周期与分享">
      <button
        v-for="opt in RANGE_OPTIONS"
        :key="opt.value"
        type="button"
        :aria-pressed="range === opt.value"
        :class="[
          'inline-flex h-9 items-center rounded-full border px-4 text-[13px] transition-colors',
          range === opt.value
            ? 'border-transparent bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
            : 'border-border/80 bg-card font-normal text-foreground hover:bg-(--md-sys-color-surface-container-high)',
        ]"
        @click="emit('update:range', opt.value)"
      >
        {{ opt.label }}
      </button>

      <button
        type="button"
        class="inline-flex h-9 items-center gap-1.5 rounded-full border border-transparent bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-92"
        @click="emit('openPoster')"
      >
        <GoogleIcon name="qr_code_2" :size="16" />
        <span>生成分享图</span>
      </button>

      <button
        type="button"
        class="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 bg-card px-4 text-[13px] font-normal text-foreground transition-colors hover:bg-(--md-sys-color-surface-container-high)"
        @click="handleShareLink"
      >
        <GoogleIcon :name="copied ? 'check' : 'share'" :size="16" />
        <span>{{ copied ? '已复制链接' : '复制链接' }}</span>
      </button>
    </div>

    <span v-if="isFetching" class="ds-micro mt-2 text-muted-foreground" aria-live="polite">
      正在更新统计…
    </span>
  </section>
</template>
