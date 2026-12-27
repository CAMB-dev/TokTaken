<script setup lang="ts">
import type {
  PublicProfileDimensionItem,
  PublicProfileHeatmapSummary,
  PublicProfileIdentity,
  PublicProfileRange,
  PublicProfileSummary,
} from '@toktaken/shared'
import { useClipboard } from '@vueuse/core'
import { computed, ref } from 'vue'
import { formatCompactTokens, formatPercent } from '~/lib/telemetry-format'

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
const avatarFailed = ref(false)

const RANGE_OPTIONS: ReadonlyArray<{ value: PublicProfileRange; label: string }> = [
  { value: 'last_7d', label: '近 7 天' },
  { value: 'last_30d', label: '近 30 天' },
  { value: 'this_year', label: '今年' },
]

const showAvatarImage = computed(() => Boolean(props.profile.avatarUrl && !avatarFailed.value))

const leftMotifs = computed(() => [
  {
    key: 'tokens',
    icon: 'toll',
    cls: 'ds-public-motif--blue hidden sm:inline-flex',
    title: `周期累计 ${formatCompactTokens(props.summary.totalTokens)} Token`,
  },
  {
    key: 'active',
    icon: 'bolt',
    cls: 'ds-public-motif--green hidden sm:inline-flex',
    title: `过去一年活跃 ${props.heatmapSummary.activeDays} 天`,
  },
])

const rightMotifs = computed(() => [
  {
    key: 'reasoning',
    icon: 'psychology',
    cls: 'ds-public-motif--purple hidden sm:inline-flex',
    title: `思考 Token 占比 ${formatPercent(props.summary.reasoningShare)}`,
  },
  {
    key: 'stack',
    icon: 'hub',
    cls: 'ds-public-motif--pink hidden sm:inline-flex',
    title: `${props.summary.activeModelCount} 个模型 · ${props.summary.activeHarnessCount} 个工具`,
  },
])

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
    <div class="flex items-center justify-center gap-4 sm:gap-7">
      <span
        v-for="motif in leftMotifs"
        :key="motif.key"
        :class="['ds-public-motif', motif.cls]"
        :title="motif.title"
        aria-hidden="true"
      >
        <GoogleIcon :name="motif.icon" :size="18" :filled="true" />
      </span>

      <div
        class="ds-avatar-scallop relative flex size-[104px] shrink-0 items-center justify-center overflow-hidden bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) sm:size-[112px]"
      >
        <img
          v-if="showAvatarImage"
          :src="profile.avatarUrl!"
          :alt="profile.displayName"
          class="size-full object-cover"
          @error="avatarFailed = true"
        >
        <span v-else class="text-[32px] font-medium tracking-tight select-none">
          {{ profile.initials }}
        </span>
      </div>

      <span
        v-for="motif in rightMotifs"
        :key="motif.key"
        :class="['ds-public-motif', motif.cls]"
        :title="motif.title"
        aria-hidden="true"
      >
        <GoogleIcon :name="motif.icon" :size="18" :filled="true" />
      </span>
    </div>

    <span
      class="mt-3.5 inline-flex max-w-[260px] items-center truncate rounded-full border border-border/80 bg-card px-3.5 py-1 text-[12px] font-medium text-foreground"
    >
      {{ highlightBadge }}
    </span>

    <h1 class="mt-3 max-w-full truncate text-[28px] font-normal leading-tight tracking-[-0.015em] text-foreground sm:text-[32px]">
      {{ profile.displayName }}
    </h1>

    <p class="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 text-[14px] text-muted-foreground">
      <span>@{{ profile.personalSlug }}</span>
      <span v-if="memberSinceLabel" aria-hidden="true">·</span>
      <span v-if="memberSinceLabel">加入于 {{ memberSinceLabel }}</span>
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
