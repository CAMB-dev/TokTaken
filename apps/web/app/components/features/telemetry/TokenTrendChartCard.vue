<script setup lang="ts">
import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import { computed, ref } from 'vue'
import { cn } from '~/lib/utils'

const props = defineProps<{
  points: TelemetryTimeSeriesPoint[]
  bucket: TimeBucketInterval
}>()

const mode = ref<'tokens' | 'requests'>('tokens')

const hasPoints = computed(() =>
  props.points.some((p) => p.totalTokens > 0 || (p.requestCount ?? p.eventCount) > 0)
)

const tokenLegend = [
  { label: '未命中输入', dotClass: 'bg-chart-1' },
  { label: '缓存读取', dotClass: 'bg-chart-2' },
  { label: '缓存写入', dotClass: 'bg-chart-4' },
  { label: '输出 Token', dotClass: 'bg-chart-3' },
] as const

const requestLegend = [
  { label: '请求次数', dotClass: 'bg-chart-1/75' },
  { label: '平均延迟', dotClass: 'bg-chart-4' },
  { label: '平均 TTFT', dotClass: 'bg-chart-5' },
] as const
</script>

<template>
  <SectionPanel
    title="Token 与请求趋势"
    description="悬停任意时间桶可查看未命中输入、缓存读写、输出 Token 与延迟明细。"
  >
    <template #actions>
      <div class="inline-flex items-center rounded-full bg-secondary/75 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'tokens'"
          :class="
            cn(
              'cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors',
              mode === 'tokens'
                ? 'bg-card text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )
          "
          @click="mode = 'tokens'"
        >
          Token 构成
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'requests'"
          :class="
            cn(
              'cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors',
              mode === 'requests'
                ? 'bg-card text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )
          "
          @click="mode = 'requests'"
        >
          请求与延迟
        </button>
      </div>
    </template>

    <div v-if="hasPoints" class="space-y-4">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span
          v-for="item in mode === 'tokens' ? tokenLegend : requestLegend"
          :key="item.label"
          class="inline-flex items-center gap-1.5"
        >
          <span :class="cn('size-2.5 rounded-full', item.dotClass)" />
          <span>{{ item.label }}</span>
        </span>
      </div>

      <TokenTrendSvgChart :points="points" :bucket="bucket" :mode="mode" />
    </div>

    <div
      v-else
      class="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/50 text-center"
    >
      <GoogleIcon name="bar_chart" :size="28" class="text-muted-foreground/70" />
      <p class="mt-2 text-sm text-muted-foreground">
        当前筛选条件下暂无时间序列数据
      </p>
    </div>
  </SectionPanel>
</template>
