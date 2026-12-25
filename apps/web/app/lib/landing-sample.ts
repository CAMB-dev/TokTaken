import type { TelemetryTimeSeriesPoint } from '@toktaken/shared'

/** 首页预览图的示例数据（单位：千 Token），页面上标注为「示例数据」。 */
const SAMPLE_CACHE_READ = [620, 780, 1140, 960, 420, 310, 890, 1260, 1380, 1050, 1490, 560, 480, 1320]

export const LANDING_SAMPLE_POINTS: TelemetryTimeSeriesPoint[] = SAMPLE_CACHE_READ.map(
  (cacheRead, index) => {
    const cacheReadTokens = cacheRead * 1000
    const inputTokens = Math.round(cacheReadTokens * (0.16 + (index % 4) * 0.03))
    const outputTokens = Math.round(cacheReadTokens * (0.09 + (index % 3) * 0.02))
    const cacheWriteTokens = Math.round(cacheReadTokens * 0.07)
    return {
      bucketStart: new Date(2026, 0, 5 + index).toISOString(),
      dimensions: {},
      eventCount: Math.round(cacheRead / 6),
      errorCount: 0,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      reasoningTokens: 0,
      totalTokens: inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens,
      totalCostUsd: 0,
      avgLatencyMs: null,
    }
  }
)
