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

const avatarFailed = ref(false)
const showAvatarImage = computed(() => Boolean(props.profile.avatarUrl && !avatarFailed.value))

const {
  hoveredIndex,
  motionFrame,
  avatarClipActive,
  avatarPathD,
  motifPaths,
  ringStyle,
  magneticOffsetFor,
  onMotifHover,
  onAvatarHover,
  handleAvatarClick,
} = usePublicProfileHeroMotion()

const avatarActionHint = computed(() =>
  motionFrame.value.phase === 'showcase' ? '点击收起动效' : '点击重播动效'
)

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
    slotClass: '[--hero-target-x:-132px] sm:[--hero-target-x:-168px]',
    hoverTwistDeg: -5,
  },
  {
    key: 'active',
    icon: 'bolt',
    statValue: `${formatExactNumber(props.heatmapSummary.activeDays)} 天`,
    statLabel: '过去一年活跃',
    title: `过去一年活跃 ${props.heatmapSummary.activeDays} 天`,
    slotClass: '[--hero-target-x:-78px] sm:[--hero-target-x:-98px]',
    hoverTwistDeg: -4,
  },
  {
    key: 'reasoning',
    icon: 'psychology',
    statValue: props.summary.outputTokens > 0 ? formatPercent(props.summary.reasoningShare) : '—',
    statLabel: '思考占比',
    title: `思考 Token 占比 ${formatPercent(props.summary.reasoningShare)}`,
    slotClass: '[--hero-target-x:78px] sm:[--hero-target-x:98px]',
    hoverTwistDeg: 4,
  },
  {
    key: 'stack',
    icon: 'hub',
    statValue: `${props.summary.activeModelCount} 模型 · ${props.summary.activeHarnessCount} 工具`,
    statLabel: '',
    title: `${props.summary.activeModelCount} 个模型 · ${props.summary.activeHarnessCount} 个工具`,
    slotClass: '[--hero-target-x:132px] sm:[--hero-target-x:168px]',
    hoverTwistDeg: 5,
  },
])
</script>

<template>
  <div class="relative flex h-[108px] w-full items-center justify-center sm:h-[124px]">
    <svg aria-hidden="true" class="pointer-events-none absolute size-0 overflow-hidden" focusable="false">
      <defs>
        <clipPath v-if="avatarClipActive" :id="avatarClipId" clipPathUnits="objectBoundingBox">
          <path :d="avatarPathD" />
        </clipPath>
      </defs>
    </svg>

    <PublicProfileHeroMotif
      v-for="(item, index) in motifs"
      :key="item.key"
      :item="item"
      :motion="motionFrame.motifs[index]!"
      :path-d="motifPaths[index]!"
      :active="hoveredIndex === index"
      :interactive="motionFrame.interactive"
      :magnetic-offset-x="magneticOffsetFor(index)"
      @hover-start="onMotifHover(index)"
      @hover-end="onMotifHover(null)"
    />

    <button
      type="button"
      class="group relative z-10 flex size-[96px] shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:size-[112px]"
      :aria-label="`${profile.displayName} 的头像，${avatarActionHint}`"
      :title="avatarActionHint"
      @mouseenter="onAvatarHover(true)"
      @mouseleave="onAvatarHover(false)"
      @focus="onAvatarHover(true)"
      @blur="onAvatarHover(false)"
      @click="handleAvatarClick"
    >
      <span
        class="ds-hero-spectrum-ring pointer-events-none absolute -inset-[5.5px] rounded-full"
        :style="ringStyle"
        aria-hidden="true"
      />
      <span
        class="relative flex size-full items-center justify-center overflow-hidden rounded-full bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) transition-transform duration-200 ease-out group-hover:scale-[1.02]"
        :style="avatarClipActive ? { clipPath: `url(#${avatarClipId})` } : undefined"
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
  </div>
</template>
