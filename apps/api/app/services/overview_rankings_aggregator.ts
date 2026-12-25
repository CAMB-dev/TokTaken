import type { OverviewRankingItem, TelemetryBreakdownItem } from '@toktaken/shared'
import type ModelPricingService from '#services/model_pricing_service'
import type { ModelUsageEntry } from '#services/model_pricing_service'

function sortRankingItems(items: OverviewRankingItem[]): OverviewRankingItem[] {
  return items.sort((a, b) => {
    if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens
    if (b.estimatedCostUsd !== a.estimatedCostUsd) return b.estimatedCostUsd - a.estimatedCostUsd
    return a.label.localeCompare(b.label)
  })
}

/**
 * Builds model ranking items directly from model breakdown rows using ModelPricingService.
 */
export function buildModelRankingItems(
  modelBreakdowns: readonly TelemetryBreakdownItem[],
  modelPricingService: ModelPricingService
): OverviewRankingItem[] {
  const items: OverviewRankingItem[] = []

  for (const row of modelBreakdowns) {
    if (!row.key || row.totalTokens <= 0) continue
    const cost = modelPricingService.estimateUsageCost(row.key, {
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
      cacheReadTokens: row.cacheReadTokens,
      cacheWriteTokens: row.cacheWriteTokens,
      cacheWriteByTtl: row.cacheWriteByTtl,
    })

    items.push({
      key: row.key,
      label: row.label?.trim() || row.key,
      totalTokens: row.totalTokens,
      estimatedCostUsd: cost.estimatedCostUsd,
      requestCount: row.requestCount,
      turnCount: row.turnCount,
    })
  }

  return sortRankingItems(items)
}

/**
 * Builds dimension ranking items (harness, device, member) by pairing exact primary breakdown
 * totals/turns with model-attributed USD cost computed from `(dimension, model)` rows.
 */
export function buildDimensionRankingItems(options: {
  primaryBreakdowns: readonly TelemetryBreakdownItem[]
  dimensionModelBreakdowns: readonly TelemetryBreakdownItem[]
  modelPricingService: ModelPricingService
  resolveLabel: (key: string) => string
}): OverviewRankingItem[] {
  const { primaryBreakdowns, dimensionModelBreakdowns, modelPricingService, resolveLabel } = options
  const usagesByKey = new Map<string, ModelUsageEntry[]>()

  for (const pair of dimensionModelBreakdowns) {
    if (!pair.key || pair.totalTokens <= 0) continue
    const list = usagesByKey.get(pair.key) ?? []
    list.push({
      model: pair.secondaryKey ?? '',
      usage: {
        inputTokens: pair.inputTokens,
        outputTokens: pair.outputTokens,
        cacheReadTokens: pair.cacheReadTokens,
        cacheWriteTokens: pair.cacheWriteTokens,
        cacheWriteByTtl: pair.cacheWriteByTtl,
      },
    })
    usagesByKey.set(pair.key, list)
  }

  const items: OverviewRankingItem[] = []

  for (const row of primaryBreakdowns) {
    if (!row.key || row.totalTokens <= 0) continue
    const usages = usagesByKey.get(row.key) ?? []
    const cost =
      usages.length > 0 ? modelPricingService.estimateUsagesCost(usages).estimatedCostUsd : 0

    items.push({
      key: row.key,
      label: resolveLabel(row.key),
      totalTokens: row.totalTokens,
      estimatedCostUsd: cost,
      requestCount: row.requestCount,
      turnCount: row.turnCount,
    })
  }

  return sortRankingItems(items)
}
