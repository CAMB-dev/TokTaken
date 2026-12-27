<script setup lang="ts">
import type { OverviewTokenBreakdown } from '@toktaken/shared'
import type { OverviewTokenSplitSegment } from '~/components/features/console/OverviewTokenSplitPopoverBody.vue'
import { computed, ref } from 'vue'
import { formatCompactTokens, formatPercent } from '~/lib/telemetry-format'

const props = defineProps<{
  breakdown: OverviewTokenBreakdown
  totalTokens: number
}>()

const hoveredKey = ref<OverviewTokenSplitSegment['key'] | null>(null)

function safeCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0
}

const safeTotalTokens = computed(() => safeCount(props.totalTokens))

const barSegments = computed<OverviewTokenSplitSegment[]>(() => {
  const b = props.breakdown
  const total = safeTotalTokens.value

  const items: Array<{
    key: OverviewTokenSplitSegment['key']
    label: string
    tokens: number
    barClass: string
  }> = [
    { key: 'input', label: '输入', tokens: b.inputTokens, barClass: 'bg-chart-2' },
    { key: 'output', label: '输出', tokens: b.normalOutputTokens, barClass: 'bg-chart-3' },
    { key: 'reasoning', label: '思考', tokens: b.reasoningTokens, barClass: 'bg-chart-5' },
    { key: 'cacheRead', label: '缓存输入', tokens: b.cacheReadTokens, barClass: 'bg-chart-1' },
    { key: 'cacheWrite', label: '缓存输出', tokens: b.cacheWriteTokens, barClass: 'bg-chart-4' },
  ]

  return items.map((item) => {
    const tokens = safeCount(item.tokens)
    const share = total > 0 ? tokens / total : 0
    return { ...item, tokens, share }
  })
})

const popoverSegments = computed<OverviewTokenSplitSegment[]>(() => {
  const b = props.breakdown
  const total = safeTotalTokens.value
  const inputTokens = safeCount(b.inputTokens)
  const normalOutputTokens = safeCount(b.normalOutputTokens)
  const reasoningTokens = safeCount(b.reasoningTokens)
  const totalOutputTokens = normalOutputTokens + reasoningTokens
  const cacheReadTokens = safeCount(b.cacheReadTokens)
  const cacheWriteTokens = safeCount(b.cacheWriteTokens)

  const shareOf = (value: number) => (total > 0 ? value / total : 0)

  return [
    {
      key: 'input',
      label: '输入',
      tokens: inputTokens,
      share: shareOf(inputTokens),
      barClass: 'bg-chart-2',
    },
    {
      key: 'output',
      label: '输出',
      tokens: totalOutputTokens,
      share: shareOf(totalOutputTokens),
      barClass: 'bg-chart-3',
    },
    {
      key: 'reasoning',
      label: '思考',
      tokens: reasoningTokens,
      share: shareOf(reasoningTokens),
      barClass: 'bg-chart-5',
      indented: true,
      parentShare: totalOutputTokens > 0 ? reasoningTokens / totalOutputTokens : null,
    },
    {
      key: 'cacheRead',
      label: '缓存输入',
      tokens: cacheReadTokens,
      share: shareOf(cacheReadTokens),
      barClass: 'bg-chart-1',
    },
    {
      key: 'cacheWrite',
      label: '缓存输出',
      tokens: cacheWriteTokens,
      share: shareOf(cacheWriteTokens),
      barClass: 'bg-chart-4',
    },
  ]
})

const visibleSegments = computed(() => barSegments.value.filter((seg) => seg.tokens > 0))

const cacheHitRate = computed<number | null>(() => {
  const input = safeCount(props.breakdown.inputTokens)
  const cacheRead = safeCount(props.breakdown.cacheReadTokens)
  const denominator = input + cacheRead
  if (denominator <= 0) return null
  return Math.min(1, Math.max(0, cacheRead / denominator))
})

const barAriaLabel = computed(() => {
  const details = popoverSegments.value
    .map((seg) => {
      const prefix = seg.indented ? '其中' : ''
      return `${prefix}${seg.label} ${formatCompactTokens(seg.tokens)}（${formatPercent(seg.share)}）`
    })
    .join('，')
  return `Token 构成，共 ${formatCompactTokens(safeTotalTokens.value)}：${details}`
})
</script>

<template>
  <div class="flex flex-col">
    <InfoPopover side="top" align="center" :side-offset="6" content-class="ds-info-popover--wide">
      <div
        class="group -my-1.5 cursor-default py-1.5 outline-none focus-visible:outline-none"
        tabindex="0"
        :aria-label="barAriaLabel"
        @mouseleave="hoveredKey = null"
      >
        <div
          class="flex h-2 w-full overflow-hidden rounded-full bg-muted transition-shadow duration-150 group-focus-visible:ring-2 group-focus-visible:ring-ring/50 group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-card"
          aria-hidden="true"
        >
          <span
            v-for="seg in visibleSegments"
            :key="seg.key"
            :class="[
              'h-full min-w-[3px] border-r border-card transition-opacity duration-150 last:border-r-0',
              seg.barClass,
              hoveredKey && hoveredKey !== seg.key ? 'opacity-30' : 'opacity-100',
            ]"
            :style="{ flexGrow: seg.tokens, flexBasis: 0 }"
            @mouseenter="hoveredKey = seg.key"
            @mouseleave="hoveredKey = null"
          />
        </div>
      </div>

      <template #content>
        <OverviewTokenSplitPopoverBody
          :segments="popoverSegments"
          :total-tokens="safeTotalTokens"
          :active-key="hoveredKey"
        />
      </template>
    </InfoPopover>

    <div class="ds-micro mt-2.5 flex items-center justify-between gap-2">
      <span class="text-muted-foreground">缓存命中率</span>
      <span class="ds-num font-medium text-foreground">
        {{ cacheHitRate !== null ? formatPercent(cacheHitRate) : '—' }}
      </span>
    </div>
  </div>
</template>
