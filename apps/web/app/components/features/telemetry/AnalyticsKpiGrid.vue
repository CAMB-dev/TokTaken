<script setup lang="ts">
import type { PersonalAnalyticsSummary } from '@toktaken/shared'
import type { KpiMeter } from '~/components/common/KpiCard.vue'
import { computed } from 'vue'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatPercent,
} from '~/lib/telemetry-format'

const props = defineProps<{ summary: PersonalAnalyticsSummary }>()

interface KpiItem {
  title: string
  caption: string
  icon: string
  value: string
  unit?: string
  exact?: string
  meter: KpiMeter
  /** 仅在超宽屏补一列，窄屏时同样的信息在「请求」卡的说明里 */
  wideOnly?: boolean
}

const items = computed<KpiItem[]>(() => {
  const s = props.summary
  const inputSide = s.inputTokens + s.cacheReadTokens + s.cacheWriteTokens
  const nonReasoning = Math.max(0, s.outputTokens - s.reasoningTokens)
  const succeeded = Math.max(0, s.requestCount - s.errorCount)

  return [
    {
      title: '总 Token',
      caption: '输入、缓存与输出合计',
      icon: 'toll',
      value: formatCompactTokens(s.totalTokens),
      exact: formatExactNumber(s.totalTokens),
      meter: {
        value: s.totalTokens > 0 ? inputSide / s.totalTokens : 0,
        leftLabel: '输入与缓存',
        leftValue: formatCompactTokens(inputSide),
        rightLabel: '输出',
        rightValue: formatCompactTokens(s.outputTokens),
      },
    },
    {
      title: '缓存命中率',
      caption: '缓存读取占全部输入的比例',
      icon: 'bolt',
      value: formatPercent(s.cacheHitRate),
      meter: {
        value: s.cacheHitRate,
        tone: 'success',
        leftLabel: '命中',
        leftValue: formatCompactTokens(s.cacheReadTokens),
        rightLabel: '未命中',
        rightValue: formatCompactTokens(s.inputTokens),
      },
    },
    {
      title: '输出 Token',
      caption: `推理占 ${formatPercent(s.reasoningShare)}`,
      icon: 'psychology',
      value: formatCompactTokens(s.outputTokens),
      exact: formatExactNumber(s.outputTokens),
      meter: {
        value: s.reasoningShare,
        leftLabel: '推理',
        leftValue: formatCompactTokens(s.reasoningTokens),
        rightLabel: '其他输出',
        rightValue: formatCompactTokens(nonReasoning),
      },
    },
    {
      title: '请求',
      caption: `平均延迟 ${formatDurationMs(s.avgLatencyMs)}，TTFT ${formatDurationMs(s.avgTtftMs)}`,
      icon: 'speed',
      value: formatCompactTokens(s.requestCount),
      unit: '次',
      exact: formatExactNumber(s.requestCount),
      meter: {
        value: s.requestCount > 0 ? succeeded / s.requestCount : 0,
        tone: 'success',
        leftLabel: '成功',
        leftValue: formatExactNumber(succeeded),
        rightLabel: '失败',
        rightValue: formatExactNumber(s.errorCount),
      },
    },
    {
      title: '平均延迟',
      caption: '从发出请求到响应结束',
      icon: 'timer',
      value: formatDurationMs(s.avgLatencyMs),
      wideOnly: true,
      meter: {
        value: s.avgLatencyMs && s.avgTtftMs ? s.avgTtftMs / s.avgLatencyMs : 0,
        leftLabel: 'TTFT',
        leftValue: formatDurationMs(s.avgTtftMs),
        rightLabel: '其余',
        rightValue:
          s.avgLatencyMs && s.avgTtftMs
            ? formatDurationMs(Math.max(0, s.avgLatencyMs - s.avgTtftMs))
            : '—',
      },
    },
  ]
})
</script>

<template>
  <section
    class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4 @min-[2200px]/page:grid-cols-5"
    aria-label="核心指标"
  >
    <KpiCard
      v-for="{ wideOnly, ...item } in items"
      :key="item.title"
      v-bind="item"
      :class="wideOnly && 'hidden @min-[2200px]/page:flex'"
    />
  </section>
</template>
