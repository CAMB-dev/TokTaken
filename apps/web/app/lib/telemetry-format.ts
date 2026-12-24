import type {
  TelemetryRangePreset,
  TelemetryRequestType,
  TimeBucketInterval,
} from '@toktaken/shared'

export type AnalyticsBucketOption = '1h' | '6h' | '1d'

export interface CacheTtlEntry {
  ttlSeconds: number
  key: string
  label: string
  shortLabel: string
  tokens: number
  share: number
}

export function defaultBucketForRange(range: TelemetryRangePreset): AnalyticsBucketOption {
  if (range === '24h') return '1h'
  if (range === '30d') return '1d'
  return '6h'
}

export function formatCompactTokens(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0
  if (safe >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(2)}B`
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(2)}M`
  if (safe >= 10_000) return `${(safe / 1_000).toFixed(1)}K`
  if (safe >= 1_000) return `${(safe / 1_000).toFixed(2)}K`
  return Math.round(safe).toLocaleString('en-US')
}

export function formatExactNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0
  return safe.toLocaleString('en-US')
}

export function formatPercent(ratio: number, digits = 1): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return '0%'
  const pct = Math.min(100, Math.max(0, ratio * 100))
  return `${pct.toFixed(digits)}%`
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  const minutes = Math.floor(ms / 60_000)
  const seconds = Math.round((ms % 60_000) / 1000)
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`
}

export function formatTtlLabel(ttlKey: string): { label: string; shortLabel: string } {
  const seconds = Number(ttlKey)
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return { label: `自定义 TTL (${ttlKey})`, shortLabel: ttlKey }
  }
  if (seconds === 300) return { label: '5 分钟缓存 (300s)', shortLabel: '5m' }
  if (seconds === 3600) return { label: '1 小时缓存 (3600s)', shortLabel: '1h' }
  if (seconds % 3600 === 0) {
    const hours = seconds / 3600
    return { label: `${hours} 小时缓存 (${seconds}s)`, shortLabel: `${hours}h` }
  }
  if (seconds % 60 === 0) {
    const mins = seconds / 60
    return { label: `${mins} 分钟缓存 (${seconds}s)`, shortLabel: `${mins}m` }
  }
  return { label: `${seconds} 秒缓存`, shortLabel: `${seconds}s` }
}

export function sortCacheWriteTtlEntries(
  cacheWriteByTtl: Record<string, number> | undefined,
  totalCacheWrite: number
): CacheTtlEntry[] {
  if (!cacheWriteByTtl) return []
  const denom = Math.max(
    totalCacheWrite,
    Object.values(cacheWriteByTtl).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0)
  )

  return Object.entries(cacheWriteByTtl)
    .filter(([, tokens]) => Number.isFinite(tokens) && tokens > 0)
    .map(([key, tokens]) => {
      const ttlSeconds = Number(key)
      const { label, shortLabel } = formatTtlLabel(key)
      return {
        ttlSeconds: Number.isFinite(ttlSeconds) ? ttlSeconds : Number.MAX_SAFE_INTEGER,
        key,
        label,
        shortLabel,
        tokens,
        share: denom > 0 ? tokens / denom : 0,
      }
    })
    .sort((a, b) => a.ttlSeconds - b.ttlSeconds)
}

const REQUEST_TYPE_LABELS: Record<TelemetryRequestType, string> = {
  main: '主请求',
  subagent: '子代理',
  compact: '上下文压缩',
  other: '其他请求',
}

export function formatRequestTypeLabel(type: string): string {
  return REQUEST_TYPE_LABELS[type as TelemetryRequestType] ?? type
}

const REASONING_EFFORT_LABELS: Record<string, string> = {
  none: '无推理 (none)',
  minimal: '极低 (minimal)',
  low: '低 (low)',
  medium: '中 (medium)',
  high: '高 (high)',
  xhigh: '极高 (xhigh)',
  max: '最大 (max)',
  unknown: '未标记',
}

export function formatReasoningEffortLabel(effort: string): string {
  const normalized = effort.trim().toLowerCase()
  return REASONING_EFFORT_LABELS[normalized] ?? effort
}

export function formatTurnStatus(status: string): {
  label: string
  tone: 'ok' | 'error' | 'warn'
} {
  switch (status) {
    case 'completed':
      return { label: '已完成', tone: 'ok' }
    case 'error':
      return { label: '错误', tone: 'error' }
    case 'cancelled':
      return { label: '已取消', tone: 'warn' }
    case 'max_steps':
      return { label: '达上限', tone: 'warn' }
    default:
      return { label: status, tone: 'ok' }
  }
}

export function formatBucketTick(iso: string, bucket: TimeBucketInterval): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  if (bucket === '1d') return `${mm}/${dd}`
  if (bucket === '6h') return `${mm}/${dd} ${hh}:00`
  return `${hh}:${min}`
}

export function formatShortDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${min}`
}
