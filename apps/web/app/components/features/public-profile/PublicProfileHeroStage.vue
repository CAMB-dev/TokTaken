<script setup lang="ts">
import type {
  PublicProfileHeatmapSummary,
  PublicProfileIdentity,
  PublicProfileSummary,
} from '@toktaken/shared'
import type { PublicProfileHeroMotifItem } from './PublicProfileHeroMotif.vue'
import { computed, ref, useId } from 'vue'
import { usePublicProfileHeroMotion } from '~/composables/shared/usePublicProfileHeroMotion'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

const props = defineProps<{
  profile: PublicProfileIdentity
  summary: PublicProfileSummary
  heatmapSummary: PublicProfileHeatmapSummary
}>()

const uid = useId()
const avatarClipId = `hero-avatar-clip-${uid}`
const motifClipIds = {
  tokens: `hero-motif-tokens-${uid}`,
  reasoning: `hero-motif-reasoning-${uid}`,
  stack: `hero-motif-stack-${uid}`,
}

const avatarFailed = ref(false)
const showAvatarImage = computed(() => Boolean(props.profile.avatarUrl && !avatarFailed.value))

const {
  hoveredIndex,
  motionFrame,
  avatarPathD,
  motifClipPaths,
  ringStyle,
  magneticOffsetFor,
  onMotifHover,
  onAvatarHover,
  replay,
} = usePublicProfileHeroMotion()

const motifs = computed<
  readonly [
    PublicProfileHeroMotifItem,
    PublicProfileHeroMotifItem,
    PublicProfileHeroMotifItem,
    PublicProfileHeroMotifItem,
  ]
>(() => [
  {
    key: 'tokens',
    icon: 'toll',
    statValue: formatCompactTokens(props.summary.totalTokens),
    statLabel: 'Token',
    title: `周期累计 ${formatCompactTokens(props.summary.totalTokens)} Token`,
    originOffsetX: 162,
  },
  {
    key: 'active',
    icon: 'bolt',
    statValue: `${formatExactNumber(props.heatmapSummary.activeDays)} 天`,
    statLabel: '过去一年活跃',
    title: `过去一年活跃 ${props.heatmapSummary.activeDays} 天`,
    originOffsetX: 90,
  },
  {
    key: 'reasoning',
    icon: 'psychology',
    statValue: props.summary.outputTokens > 0 ? formatPercent(props.summary.reasoningShare) : '—',
    statLabel: '思考占比',
    title: `思考 Token 占比 ${formatPercent(props.summary.reasoningShare)}`,
    originOffsetX: -90,
  },
  {
    key: 'stack',
    icon: 'hub',
    statValue: `${props.summary.activeModelCount} 模型 · ${props.summary.activeHarnessCount} 工具`,
    statLabel: '',
    title: `${props.summary.activeModelCount} 个模型 · ${props.summary.activeHarnessCount} 个工具`,
    originOffsetX: -162,
  },
])
</script>

<template>
  <div class="relative flex items-center justify-center gap-3 sm:gap-5">
    <svg aria-hidden="true" class="pointer-events-none absolute size-0 overflow-hidden" focusable="false">
      <defs>
        <clipPath :id="avatarClipId" clipPathUnits="objectBoundingBox">
          <path :d="avatarPathD" />
        </clipPath>
        <clipPath v-if="motifClipPaths.tokens" :id="motifClipIds.tokens" clipPathUnits="objectBoundingBox">
          <path :d="motifClipPaths.tokens" />
        </clipPath>
        <clipPath v-if="motifClipPaths.reasoning" :id="motifClipIds.reasoning" clipPathUnits="objectBoundingBox">
          <path :d="motifClipPaths.reasoning" />
        </clipPath>
        <clipPath v-if="motifClipPaths.stack" :id="motifClipIds.stack" clipPathUnits="objectBoundingBox">
          <path :d="motifClipPaths.stack" />
        </clipPath>
      </defs>
    </svg>

    <PublicProfileHeroMotif
      :item="motifs[0]"
      :motion="motionFrame.motifs[0]"
      :clip-id="motifClipPaths.tokens ? motifClipIds.tokens : null"
      :active="hoveredIndex === 0"
      :interactive="motionFrame.done"
      :magnetic-offset-x="magneticOffsetFor(0)"
      @hover-start="onMotifHover(0)"
      @hover-end="onMotifHover(null)"
    />
    <PublicProfileHeroMotif
      :item="motifs[1]"
      :motion="motionFrame.motifs[1]"
      :clip-id="null"
      :active="hoveredIndex === 1"
      :interactive="motionFrame.done"
      :magnetic-offset-x="magneticOffsetFor(1)"
      @hover-start="onMotifHover(1)"
      @hover-end="onMotifHover(null)"
    />

    <button
      type="button"
      class="group relative z-10 flex size-[104px] shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:size-[112px]"
      :aria-label="`${profile.displayName} 的头像，点击重播入场动效`"
      title="点击重播动效"
      @mouseenter="onAvatarHover(true)"
      @mouseleave="onAvatarHover(false)"
      @focus="onAvatarHover(true)"
      @blur="onAvatarHover(false)"
      @click="replay"
    >
      <span
        class="ds-hero-spectrum-ring pointer-events-none absolute -inset-[5px] rounded-full"
        :style="ringStyle"
        aria-hidden="true"
      />
      <span
        class="relative flex size-full items-center justify-center overflow-hidden bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) transition-transform duration-250 ease-out group-hover:scale-[1.03]"
        :style="{ clipPath: `url(#${avatarClipId})` }"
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
      </span>
    </button>

    <PublicProfileHeroMotif
      :item="motifs[2]"
      :motion="motionFrame.motifs[2]"
      :clip-id="motifClipPaths.reasoning ? motifClipIds.reasoning : null"
      :active="hoveredIndex === 2"
      :interactive="motionFrame.done"
      :magnetic-offset-x="magneticOffsetFor(2)"
      @hover-start="onMotifHover(2)"
      @hover-end="onMotifHover(null)"
    />
    <PublicProfileHeroMotif
      :item="motifs[3]"
      :motion="motionFrame.motifs[3]"
      :clip-id="motifClipPaths.stack ? motifClipIds.stack : null"
      :active="hoveredIndex === 3"
      :interactive="motionFrame.done"
      :magnetic-offset-x="magneticOffsetFor(3)"
      @hover-start="onMotifHover(3)"
      @hover-end="onMotifHover(null)"
    />
  </div>
</template>
