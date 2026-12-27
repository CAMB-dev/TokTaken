import { test } from '@japa/runner'
import type { TelemetryBreakdownItem, TelemetrySummaryMetrics } from '@toktaken/shared'
import ModelPricingService from '#services/model_pricing_service'
import { buildPersonalModelsToolsAnalytics } from '#services/personal_models_tools_aggregator'

function makeSummary(overrides: Partial<TelemetrySummaryMetrics> = {}): TelemetrySummaryMetrics {
  return {
    eventCount: 0,
    requestCount: 0,
    turnCount: 0,
    errorCount: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    cacheWriteByTtl: {},
    reasoningTokens: 0,
    totalTokens: 0,
    totalCostUsd: 0,
    avgLatencyMs: null,
    avgTtftMs: null,
    outputTokensPerSec: null,
    avgTurnDurationMs: null,
    ...overrides,
  }
}

function makeBreakdown(
  overrides: Partial<TelemetryBreakdownItem> & Pick<TelemetryBreakdownItem, 'key'>
): TelemetryBreakdownItem {
  return {
    requestCount: 1,
    turnCount: 1,
    errorCount: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    cacheWriteByTtl: {},
    reasoningTokens: 0,
    totalTokens: 0,
    avgLatencyMs: null,
    avgTtftMs: null,
    outputTokensPerSec: null,
    avgTurnDurationMs: null,
    ...overrides,
  }
}

test.group('personal_models_tools_aggregator', () => {
  const pricing = new ModelPricingService()

  test('computes top model, top harness, model-attributed cost, cache hit rate, speed, turn duration, and pairings', ({
    assert,
  }) => {
    const result = buildPersonalModelsToolsAnalytics({
      summary: makeSummary({
        requestCount: 15,
        turnCount: 6,
        errorCount: 1,
        inputTokens: 200_000,
        outputTokens: 100_000,
        cacheReadTokens: 800_000,
        cacheWriteTokens: 50_000,
        reasoningTokens: 40_000,
        totalTokens: 1_150_000,
        avgLatencyMs: 3200,
        avgTtftMs: 420,
        outputTokensPerSec: 82.5,
        avgTurnDurationMs: 18_500,
      }),
      modelBreakdowns: [
        makeBreakdown({
          key: 'claude-opus-4-6',
          requestCount: 5,
          turnCount: 2,
          inputTokens: 80_000,
          outputTokens: 40_000,
          cacheReadTokens: 320_000,
          cacheWriteTokens: 50_000,
          cacheWriteByTtl: { '3600': 50_000 },
          reasoningTokens: 25_000,
          totalTokens: 490_000,
          avgLatencyMs: 5100,
          avgTtftMs: 650,
          outputTokensPerSec: 58.2,
          avgTurnDurationMs: 28_000,
        }),
        makeBreakdown({
          key: 'gemini-4-neon',
          requestCount: 10,
          turnCount: 4,
          inputTokens: 120_000,
          outputTokens: 60_000,
          cacheReadTokens: 480_000,
          reasoningTokens: 15_000,
          totalTokens: 660_000,
          avgLatencyMs: 2250,
          avgTtftMs: 310,
          outputTokensPerSec: 104.8,
          avgTurnDurationMs: 13_750,
        }),
      ],
      harnessBreakdowns: [
        makeBreakdown({
          key: 'antigravity-cli',
          requestCount: 12,
          turnCount: 5,
          inputTokens: 150_000,
          outputTokens: 70_000,
          cacheReadTokens: 550_000,
          reasoningTokens: 20_000,
          totalTokens: 770_000,
          avgLatencyMs: 2800,
          outputTokensPerSec: 95.4,
          avgTurnDurationMs: 16_000,
        }),
        makeBreakdown({
          key: 'claude-code',
          requestCount: 3,
          turnCount: 1,
          inputTokens: 50_000,
          outputTokens: 30_000,
          cacheReadTokens: 250_000,
          cacheWriteTokens: 50_000,
          cacheWriteByTtl: { '3600': 50_000 },
          reasoningTokens: 20_000,
          totalTokens: 380_000,
          avgLatencyMs: 4900,
          outputTokensPerSec: 52.1,
          avgTurnDurationMs: 31_000,
        }),
      ],
      reasoningEffortBreakdowns: [
        makeBreakdown({
          key: 'high',
          requestCount: 9,
          turnCount: 4,
          inputTokens: 110_000,
          outputTokens: 70_000,
          cacheReadTokens: 500_000,
          cacheWriteTokens: 50_000,
          cacheWriteByTtl: { '3600': 50_000 },
          reasoningTokens: 35_000,
          totalTokens: 730_000,
          avgLatencyMs: 4100,
          outputTokensPerSec: 71.0,
          avgTurnDurationMs: 24_000,
        }),
        makeBreakdown({
          key: 'none',
          requestCount: 6,
          turnCount: 2,
          inputTokens: 90_000,
          outputTokens: 30_000,
          cacheReadTokens: 300_000,
          reasoningTokens: 5_000,
          totalTokens: 420_000,
          avgLatencyMs: 1850,
          outputTokensPerSec: 112.0,
          avgTurnDurationMs: 9_500,
        }),
      ],
      harnessModelBreakdowns: [
        makeBreakdown({
          key: 'antigravity-cli',
          secondaryKey: 'gemini-4-neon',
          requestCount: 10,
          turnCount: 4,
          inputTokens: 120_000,
          outputTokens: 60_000,
          cacheReadTokens: 480_000,
          reasoningTokens: 15_000,
          totalTokens: 660_000,
          totalDurationMs: 22_500,
          avgLatencyMs: 2250,
          outputTokensPerSec: 104.8,
          avgTurnDurationMs: 13_750,
        }),
        makeBreakdown({
          key: 'antigravity-cli',
          secondaryKey: 'claude-opus-4-6',
          requestCount: 2,
          turnCount: 1,
          inputTokens: 30_000,
          outputTokens: 10_000,
          cacheReadTokens: 70_000,
          reasoningTokens: 5_000,
          totalTokens: 110_000,
          totalDurationMs: 9_800,
          avgLatencyMs: 4900,
          outputTokensPerSec: 61.5,
          avgTurnDurationMs: 25_000,
        }),
        makeBreakdown({
          key: 'claude-code',
          secondaryKey: 'claude-opus-4-6',
          requestCount: 3,
          turnCount: 1,
          inputTokens: 50_000,
          outputTokens: 30_000,
          cacheReadTokens: 250_000,
          cacheWriteTokens: 50_000,
          cacheWriteByTtl: { '3600': 50_000 },
          reasoningTokens: 20_000,
          totalTokens: 380_000,
          totalDurationMs: 14_700,
          avgLatencyMs: 4900,
          outputTokensPerSec: 52.1,
          avgTurnDurationMs: 31_000,
        }),
      ],
      effortModelBreakdowns: [
        makeBreakdown({
          key: 'high',
          secondaryKey: 'claude-opus-4-6',
          inputTokens: 80_000,
          outputTokens: 40_000,
          cacheReadTokens: 320_000,
          cacheWriteTokens: 50_000,
          cacheWriteByTtl: { '3600': 50_000 },
          totalTokens: 490_000,
        }),
        makeBreakdown({
          key: 'high',
          secondaryKey: 'gemini-4-neon',
          inputTokens: 30_000,
          outputTokens: 30_000,
          cacheReadTokens: 180_000,
          totalTokens: 240_000,
        }),
        makeBreakdown({
          key: 'none',
          secondaryKey: 'gemini-4-neon',
          inputTokens: 90_000,
          outputTokens: 30_000,
          cacheReadTokens: 300_000,
          totalTokens: 420_000,
        }),
      ],
      harnessEffortBreakdowns: [
        makeBreakdown({ key: 'antigravity-cli', secondaryKey: 'none', totalTokens: 420_000 }),
        makeBreakdown({ key: 'antigravity-cli', secondaryKey: 'high', totalTokens: 350_000 }),
        makeBreakdown({ key: 'claude-code', secondaryKey: 'high', totalTokens: 380_000 }),
      ],
      modelPricingService: pricing,
    })

    // Summary assertions
    assert.equal(result.summary.totalTokens, 1_150_000)
    assert.equal(result.summary.normalOutputTokens, 60_000)
    assert.equal(result.summary.reasoningTokens, 40_000)
    assert.closeTo(result.summary.cacheHitRate, 0.8, 0.0001)
    assert.closeTo(result.summary.reasoningShare, 0.4, 0.0001)
    assert.equal(result.summary.outputTokensPerSec, 82.5)
    assert.equal(result.summary.avgTurnDurationMs, 18_500)
    assert.equal(result.summary.activeModelCount, 2)
    assert.equal(result.summary.activeHarnessCount, 2)
    assert.equal(result.summary.activeReasoningEffortCount, 2)
    assert.isAbove(result.summary.estimatedCostUsd, 0)
    assert.isAbove(result.summary.cacheSavingsUsd, 0)

    // Top model & top harness (ranked by totalTokens DESC)
    assert.equal(result.topModel?.key, 'gemini-4-neon')
    assert.equal(result.topHarness?.key, 'antigravity-cli')

    // Model details & pairings
    const gemini = result.models[0]!
    const opus = result.models[1]!
    assert.equal(gemini.primaryReasoningEffort, 'none')
    assert.equal(gemini.outputTokensPerSec, 104.8)
    assert.equal(gemini.avgTurnDurationMs, 13_750)
    assert.closeTo(gemini.cacheHitRate, 0.8, 0.0001)
    assert.equal(gemini.harnesses[0]?.key, 'antigravity-cli')

    assert.equal(opus.primaryReasoningEffort, 'high')
    assert.isAbove(opus.estimatedCostUsd, gemini.estimatedCostUsd)
    assert.lengthOf(opus.harnesses, 2)
    assert.equal(opus.harnesses[0]?.key, 'claude-code')

    // Harness details & pairings
    const agy = result.harnesses[0]!
    const claudeCode = result.harnesses[1]!
    assert.equal(agy.topModels[0]?.key, 'gemini-4-neon')
    assert.equal(agy.primaryReasoningEffort, 'none')
    assert.equal(agy.avgTurnDurationMs, 16_000)

    assert.equal(claudeCode.topModels[0]?.key, 'claude-opus-4-6')
    assert.equal(claudeCode.primaryReasoningEffort, 'high')
    assert.isAbove(claudeCode.estimatedCostUsd, agy.estimatedCostUsd)

    // (Harness × Model) scatter points sorted by totalTokens DESC
    assert.lengthOf(result.harnessModels, 3)
    assert.equal(result.harnessModels[0]?.key, 'antigravity-cli::gemini-4-neon')
    assert.equal(result.harnessModels[0]?.totalDurationMs, 22_500)
    assert.equal(result.harnessModels[0]?.avgTurnDurationMs, 13_750)
    assert.equal(result.harnessModels[0]?.outputTokensPerSec, 104.8)
    assert.closeTo(result.harnessModels[0]?.cacheHitRate ?? 0, 0.8, 0.0001)
    assert.equal(result.harnessModels[1]?.key, 'claude-code::claude-opus-4-6')
    assert.equal(result.harnessModels[1]?.totalDurationMs, 14_700)
    assert.isAbove(
      result.harnessModels[1]?.estimatedCostUsd ?? 0,
      result.harnessModels[0]?.estimatedCostUsd ?? 0
    )
    assert.equal(result.harnessModels[2]?.key, 'antigravity-cli::claude-opus-4-6')

    // Reasoning effort details
    const high = result.reasoningEfforts[0]!
    const none = result.reasoningEfforts[1]!
    assert.equal(high.key, 'high')
    assert.closeTo(high.reasoningShare, 0.5, 0.0001)
    assert.equal(high.avgTurnDurationMs, 24_000)
    assert.equal(high.topModels[0]?.key, 'claude-opus-4-6')
    assert.isAbove(high.estimatedCostUsd, none.estimatedCostUsd)
  })

  test('handles empty window cleanly with null spotlight entities and zero rates', ({ assert }) => {
    const result = buildPersonalModelsToolsAnalytics({
      summary: makeSummary(),
      modelBreakdowns: [],
      harnessBreakdowns: [],
      reasoningEffortBreakdowns: [],
      harnessModelBreakdowns: [],
      effortModelBreakdowns: [],
      harnessEffortBreakdowns: [],
      modelPricingService: pricing,
    })

    assert.isNull(result.topModel)
    assert.isNull(result.topHarness)
    assert.lengthOf(result.models, 0)
    assert.lengthOf(result.harnesses, 0)
    assert.lengthOf(result.harnessModels, 0)
    assert.lengthOf(result.reasoningEfforts, 0)
    assert.equal(result.summary.totalTokens, 0)
    assert.equal(result.summary.estimatedCostUsd, 0)
    assert.equal(result.summary.cacheHitRate, 0)
    assert.isNull(result.summary.outputTokensPerSec)
    assert.isNull(result.summary.avgTurnDurationMs)
  })
})
