<script setup lang="ts">
import { LANDING_SAMPLE_POINTS } from '~/lib/landing-sample'
import { formatCompactTokens, formatPercent } from '~/lib/telemetry-format'

const sum = (key: 'totalTokens' | 'cacheReadTokens' | 'inputTokens') =>
  LANDING_SAMPLE_POINTS.reduce((total, point) => total + point[key], 0)

const totalTokens = sum('totalTokens')
const cacheRead = sum('cacheReadTokens')
const uncached = sum('inputTokens')
const hitRate = cacheRead / (cacheRead + uncached)
</script>

<template>
  <figure class="grid min-w-0 gap-5 sm:grid-cols-2">
    <KpiCard
      title="总 Token"
      :value="formatCompactTokens(totalTokens)"
      :meter="{
        value: cacheRead / totalTokens,
        leftLabel: '缓存读取',
        leftValue: formatCompactTokens(cacheRead),
        rightLabel: '其他',
        rightValue: formatCompactTokens(totalTokens - cacheRead),
      }"
    />
    <KpiCard
      title="缓存命中率"
      :value="formatPercent(hitRate)"
      :meter="{
        value: hitRate,
        tone: 'success',
        leftLabel: '命中',
        leftValue: formatCompactTokens(cacheRead),
        rightLabel: '未命中',
        rightValue: formatCompactTokens(uncached),
      }"
    />
    <div class="ds-card ds-card--pad min-w-0 sm:col-span-2">
      <TelemetryTrendChart :points="LANDING_SAMPLE_POINTS" bucket="1d" metric="tokens" :height="220" />
      <TrendLegend metric="tokens" class="mt-3" />
    </div>
    <figcaption class="ds-micro sm:col-span-2">示例数据</figcaption>
  </figure>
</template>
