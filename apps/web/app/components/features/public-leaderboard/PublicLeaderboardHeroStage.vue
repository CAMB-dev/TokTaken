<script setup lang="ts">
import type { PublicLeaderboardSummary } from '@toktaken/shared'
import type { PublicProfileHeroMotifItem } from '~/components/features/public-profile/PublicProfileHeroMotif.vue'
import { computed, useId } from 'vue'
import { usePublicLeaderboardHeroMotion } from '~/composables/shared/usePublicLeaderboardHeroMotion'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

const props = defineProps<{
  summary: PublicLeaderboardSummary | null
}>()

const uid = useId()
const trophyClipId = `leaderboard-trophy-clip-${uid}`

const {
  hoveredIndex,
  reducedMotion,
  motionFrame,
  trophyClipActive,
  trophyPathD,
  motifPaths,
  trophyBadgeStyle,
  trophyIconStyle,
  magneticOffsetFor,
  onMotifHover,
  onTrophyHover,
  replay,
} = usePublicLeaderboardHeroMotion()

const motifs = computed<readonly [PublicProfileHeroMotifItem, PublicProfileHeroMotifItem]>(() => {
  const s = props.summary
  const hasStats = Boolean(s && s.activeDeveloperCount > 0)
  return [
    {
      key: 'tokens',
      icon: 'toll',
      statValue: hasStats ? formatCompactTokens(s!.totalTokens) : '',
      statLabel: '累计 Token',
      title: hasStats ? `社区累计 ${formatCompactTokens(s!.totalTokens)} Token` : '社区总 Token',
      slotClass: '[--hero-target-x:-84px] sm:[--hero-target-x:-102px]',
      hoverTwistDeg: -5,
    },
    {
      key: 'reasoning',
      icon: 'psychology',
      statValue: hasStats ? formatPercent(s!.avgCacheHitRate) : '',
      statLabel: hasStats ? `缓存命中 · ${formatExactNumber(s!.turnCount)} 轮` : '',
      title: hasStats
        ? `平均缓存命中 ${formatPercent(s!.avgCacheHitRate)} · ${formatExactNumber(s!.turnCount)} 轮对话`
        : '社区对话与缓存效率',
      slotClass: '[--hero-target-x:84px] sm:[--hero-target-x:102px]',
      hoverTwistDeg: 5,
    },
  ]
})

const canFloat = computed(() => motionFrame.value.done && !reducedMotion.value)
</script>

<template>
  <div class="relative flex h-[92px] w-full items-center justify-center sm:h-[98px]">
    <svg aria-hidden="true" class="pointer-events-none absolute size-0 overflow-hidden" focusable="false">
      <defs>
        <clipPath v-if="trophyClipActive" :id="trophyClipId" clipPathUnits="objectBoundingBox">
          <path :d="trophyPathD" />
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
      :interactive="motionFrame.done"
      :magnetic-offset-x="magneticOffsetFor(index)"
      :ambient-float="canFloat ? (index === 0 ? 'left' : 'right') : null"
      @hover-start="onMotifHover(index)"
      @hover-end="onMotifHover(null)"
    />

    <button
      type="button"
      class="group relative z-10 flex size-[82px] shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:size-[88px]"
      aria-label="公开排行榜奖杯徽章，点击重播动效"
      title="点击重播动效"
      :style="trophyBadgeStyle"
      @mouseenter="onTrophyHover(true)"
      @mouseleave="onTrophyHover(false)"
      @focus="onTrophyHover(true)"
      @blur="onTrophyHover(false)"
      @click="replay"
    >
      <span
        class="relative flex size-full items-center justify-center overflow-hidden rounded-full bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) transition-transform duration-200 ease-out group-hover:scale-[1.04]"
        :style="trophyClipActive ? { clipPath: `url(#${trophyClipId})` } : undefined"
      >
        <span class="inline-flex items-center justify-center" :style="trophyIconStyle">
          <GoogleIcon name="emoji_events" :size="36" :filled="true" />
        </span>
      </span>
    </button>
  </div>
</template>
