import { test } from '@japa/runner'
import type { TelemetryBreakdownItem } from '@toktaken/shared'
import ModelPricingService from '#services/model_pricing_service'

function makeModelItem(
  key: string,
  overrides: Partial<TelemetryBreakdownItem> = {}
): TelemetryBreakdownItem {
  return {
    key,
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
    ...overrides,
  }
}

test.group('ModelPricingService', () => {
  const service = new ModelPricingService()

  test('resolves known Claude, GPT, Gemini, DeepSeek rates with provider prefixes and falls back cleanly', ({
    assert,
  }) => {
    const opus46 = service.resolveRate('anthropic/claude-opus-4-6')
    assert.equal(opus46.input, 5)
    assert.equal(opus46.output, 25)
    assert.equal(opus46.cacheRead, 0.5)
    assert.equal(opus46.cacheWrite5m, 6.25)
    assert.equal(opus46.cacheWrite1h, 10)

    const sonnet = service.resolveRate('claude-sonnet-4-6-20260201')
    assert.equal(sonnet.input, 3)
    assert.equal(sonnet.output, 15)

    const codex = service.resolveRate('openai/gpt-5.2-codex')
    assert.equal(codex.input, 1.75)
    assert.equal(codex.output, 14)

    const gemini = service.resolveRate('gemini-4-neon')
    assert.equal(gemini.input, 1.25)
    assert.equal(gemini.output, 10)

    const fallback = service.resolveRate('custom-local-llm-70b')
    assert.equal(fallback.input, 2)
    assert.equal(fallback.output, 10)
  })

  test('computes USD cost and cache savings with TTL-tiered cache writes and zero double-counting of reasoning tokens', ({
    assert,
  }) => {
    // claude-sonnet-4-6: input=$3, output=$15, cacheRead=$0.30, write5m=$3.75, write1h=$6.00
    // input: 1M -> $3.00
    // output: 500k (includes 200k reasoning — NOT double-counted) -> $7.50
    // cacheRead: 2M -> $0.60 (savings vs $3.00 input = 2 * ($3.00 - $0.30) = $5.40)
    // cacheWrite: 1M total = 600k @ 300s ($2.25) + 400k @ 3600s ($2.40) = $4.65
    // total = 3.00 + 7.50 + 0.60 + 4.65 = $15.75
    const estimate = service.estimateBreakdownCost([
      makeModelItem('claude-sonnet-4-6', {
        inputTokens: 1_000_000,
        outputTokens: 500_000,
        reasoningTokens: 200_000,
        cacheReadTokens: 2_000_000,
        cacheWriteTokens: 1_000_000,
        cacheWriteByTtl: { '300': 600_000, '3600': 400_000 },
      }),
    ])

    assert.equal(estimate.estimatedCostUsd, 15.75)
    assert.equal(estimate.cacheSavingsUsd, 5.4)
  })

  test('applies 5m write rate to untiered cache writes and returns zero for empty breakdown', ({
    assert,
  }) => {
    assert.deepEqual(service.estimateBreakdownCost([]), {
      estimatedCostUsd: 0,
      cacheSavingsUsd: 0,
    })

    // claude-opus-4-6: cacheWrite5m = $6.25/M, untiered 200k -> $1.25
    const estimate = service.estimateBreakdownCost([
      makeModelItem('claude-opus-4-6', {
        cacheWriteTokens: 200_000,
        cacheWriteByTtl: {},
      }),
    ])
    assert.equal(estimate.estimatedCostUsd, 1.25)
    assert.equal(estimate.cacheSavingsUsd, 0)
  })

  test('estimateUsageCost prices a single model usage record and estimateUsagesCost avoids rounding drift across many small rows', ({
    assert,
  }) => {
    // claude-sonnet-4-6: input=$3/M, output=$15/M, cacheRead=$0.30/M, write1h=$6/M
    const single = service.estimateUsageCost('claude-sonnet-4-6', {
      inputTokens: 100_000,
      outputTokens: 20_000,
      cacheReadTokens: 100_000,
      cacheWriteTokens: 50_000,
      cacheWriteByTtl: { '3600': 50_000 },
    })
    assert.equal(single.estimatedCostUsd, 0.93)
    assert.equal(single.cacheSavingsUsd, 0.27)

    // 10 tiny entries each costing $0.00004 (1000 input tokens on $0.04/M? Use gpt-5-nano: input=$0.05/M -> 800 tokens = $0.00004)
    // Individually each would round to $0.0000, so summing unrounded raw costs yields $0.0004 cleanly!
    const tinyEntries = Array.from({ length: 10 }, () => ({
      model: 'gpt-5-nano',
      usage: {
        inputTokens: 800,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      },
    }))
    assert.equal(service.estimateUsageCost('gpt-5-nano', tinyEntries[0]!.usage).estimatedCostUsd, 0)
    assert.equal(service.estimateUsagesCost(tinyEntries).estimatedCostUsd, 0.0004)
  })
})
