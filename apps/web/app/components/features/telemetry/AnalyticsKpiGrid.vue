<script setup lang="ts">
import type { PersonalAnalyticsSummary } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatPercent,
} from '~/lib/telemetry-format'

const props = defineProps<{
  summary: PersonalAnalyticsSummary
}>()

const totalInputCombined = computed(
  () => props.summary.inputTokens + props.summary.cacheReadTokens + props.summary.cacheWriteTokens
)

const totalTokensFootnote = computed(
  () =>
    `总输入 ${formatCompactTokens(totalInputCombined.value)} · 未命中 ${formatCompactTokens(props.summary.inputTokens)}`
)

const cacheFootnote = computed(
  () =>
    `命中 ${formatCompactTokens(props.summary.cacheReadTokens)} · 写入 ${formatCompactTokens(props.summary.cacheWriteTokens)}`
)

const outputFootnote = computed(
  () =>
    `推理 ${formatCompactTokens(props.summary.reasoningTokens)} (${formatPercent(props.summary.reasoningShare)})`
)

const callsSubvalue = computed(
  () => `${formatExactNumber(props.summary.turnCount)} Turns · 错误率 ${formatPercent(props.summary.errorRate)}`
)

const callsFootnote = computed(() => {
  const ttft = formatDurationMs(props.summary.avgTtftMs)
  const latency = formatDurationMs(props.summary.avgLatencyMs)
  return `平均延迟 ${latency} · TTFT ${ttft}`
})
</script>

<template>
  <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="核心指标概览">
    <AnalyticsKpiCard
      label="总 Token 消耗"
      :value="formatCompactTokens(summary.totalTokens)"
      :subvalue="`${formatExactNumber(summary.totalTokens)} tokens`"
      :footnote="totalTokensFootnote"
      icon="insights"
      tone="purple"
    />

    <AnalyticsKpiCard
      label="缓存命中率"
      :value="formatPercent(summary.cacheHitRate)"
      :subvalue="`${formatExactNumber(summary.cacheReadTokens)} 缓存读取`"
      :footnote="cacheFootnote"
      icon="bolt"
      tone="emerald"
      :filled="true"
    />

    <AnalyticsKpiCard
      label="输出与推理"
      :value="formatCompactTokens(summary.outputTokens)"
      :subvalue="`${formatExactNumber(summary.outputTokens)} 输出 tokens`"
      :footnote="outputFootnote"
      icon="psychology"
      tone="blue"
    />

    <AnalyticsKpiCard
      label="调用与延迟"
      :value="`${formatCompactTokens(summary.requestCount)} 次`"
      :subvalue="callsSubvalue"
      :footnote="callsFootnote"
      icon="speed"
      tone="amber"
    />
  </section>
</template>
