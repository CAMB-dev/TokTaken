<script setup lang="ts">
import { formatCompactTokens, formatPercent } from '~/lib/telemetry-format'

export interface OverviewTokenSplitSegment {
  key: 'input' | 'output' | 'reasoning' | 'cacheRead' | 'cacheWrite'
  label: string
  tokens: number
  share: number
  barClass: string
  /** Render as an indented child row under its parent category (e.g. reasoning under output) */
  indented?: boolean
  /** Optional share within parent category for hover detail */
  parentShare?: number | null
}

defineProps<{
  segments: OverviewTokenSplitSegment[]
  totalTokens: number
  activeKey: OverviewTokenSplitSegment['key'] | null
}>()
</script>

<template>
  <div>
    <div class="flex items-baseline justify-between gap-4">
      <span class="ds-title-s text-foreground">Token 构成</span>
      <span class="ds-title-s ds-num text-foreground">
        {{ formatCompactTokens(totalTokens) }}
      </span>
    </div>

    <ul class="mt-2 space-y-0.5 border-t pt-2">
      <li
        v-for="seg in segments"
        :key="seg.key"
        :title="
          seg.indented && seg.parentShare != null
            ? `占总 Token ${formatPercent(seg.share)} · 占总输出 ${formatPercent(seg.parentShare)}`
            : undefined
        "
        :class="[
          'ds-micro -mx-1.5 grid grid-cols-[minmax(0,1fr)_auto_3.25rem] items-center gap-x-3 rounded-[var(--md-sys-shape-corner-small)] px-1.5 py-1 transition-colors duration-150',
          activeKey === seg.key ? 'bg-muted/70' : '',
        ]"
      >
        <span
          :class="[
            'flex min-w-0 items-center',
            seg.indented ? 'gap-1.5 text-muted-foreground' : 'gap-2 text-foreground',
          ]"
        >
          <span
            v-if="seg.indented"
            class="ml-[3px] inline-block h-2.5 w-2 shrink-0 -translate-y-[2px] rounded-bl-[2px] border-b border-l border-(--md-sys-color-outline-variant)"
            aria-hidden="true"
          />
          <span :class="['h-2 w-2 shrink-0 rounded-full', seg.barClass]" aria-hidden="true" />
          <span class="truncate">{{ seg.label }}</span>
        </span>
        <span
          :class="[
            'ds-num whitespace-nowrap text-right',
            seg.indented
              ? 'font-normal text-muted-foreground'
              : seg.tokens > 0
                ? 'font-medium text-foreground'
                : 'text-muted-foreground',
          ]"
        >
          {{ formatCompactTokens(seg.tokens) }}
        </span>
        <span
          :class="[
            'ds-num whitespace-nowrap text-right',
            activeKey === seg.key ? 'text-foreground' : 'text-muted-foreground',
          ]"
        >
          {{ formatPercent(seg.share) }}
        </span>
      </li>
    </ul>
  </div>
</template>
