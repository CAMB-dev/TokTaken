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

const COMPACT_UNITS = ['', 'K', 'M', 'B', 'T'] as const

/** 1000 进位：1 位整数保留 2 位小数（1.53M），2 位及以上保留 1 位（15.3M）。 */
export function formatCompactTokens(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0
  if (Math.round(safe) < 1000) return String(Math.round(safe))

  let scaled = safe
  let unit = 0
  // 999.95 会进位成 1000.0，直接升到下一个单位
  while (scaled >= 999.95 && unit < COMPACT_UNITS.length - 1) {
    scaled /= 1000
    unit += 1
  }
  return `${scaled.toFixed(scaled < 9.995 ? 2 : 1)}${COMPACT_UNITS[unit]}`
}

/** 坐标轴刻度：去掉多余的尾零（15M、2.5M），整条轴读起来一致。 */
export function formatAxisCount(value: number): string {
  return formatCompactTokens(value).replace(/\.?0+(?=[KMBT]$)/, '')
}

export function formatExactNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0
  return safe.toLocaleString('en-US')
}

/** 默认 1 位小数，小于 1% 时 2 位，极小的非零值显示 <0.01%。 */
export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return '0%'
  const pct = Math.min(100, ratio * 100)
  if (pct < 0.01) return '<0.01%'
  if (pct < 1) return `${pct.toFixed(2)}%`
  return pct === 100 ? '100%' : `${pct.toFixed(1)}%`
}

function formatLongDurationMs(ms: number): string {
  if (ms < 999.5) return `${Math.round(ms)} ms`
  if (ms < 59_950) return `${(ms / 1000).toFixed(1)} s`

  const totalSeconds = Math.round(ms / 1000)
  if (totalSeconds < 3600) {
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`
  }

  const totalMinutes = Math.round(totalSeconds / 60)
  if (totalMinutes < 1440) {
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`
  }

  const totalHours = Math.round(totalMinutes / 60)
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  return hours > 0 ? `${formatExactNumber(days)}d ${hours}h` : `${formatExactNumber(days)}d`
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '—'
  return formatLongDurationMs(ms)
}

/** 格式化模型有效输出速度（tok/s），无效或空值统一返回 `—`。 */
export function formatTokensPerSec(tps: number | null | undefined): string {
  if (tps === null || tps === undefined || !Number.isFinite(tps) || tps <= 0) return '—'
  if (tps < 0.1) return '<0.1 tok/s'
  if (tps >= 1000) return `${formatCompactTokens(tps)} tok/s`
  return `${tps >= 100 ? Math.round(tps) : tps.toFixed(1)} tok/s`
}

/** 格式化 Agent 累计 / 人均运行时长，按毫秒、秒、分钟、小时与天自动进位。 */
export function formatAgentDurationMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '—'
  if (ms === 0) return '0 s'
  return formatLongDurationMs(ms)
}

export function formatTtlLabel(ttlKey: string): { label: string; shortLabel: string } {
  const seconds = Number(ttlKey)
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return { label: `自定义 TTL (${ttlKey})`, shortLabel: ttlKey }
  }
  if (seconds === 300) return { label: '5 分钟', shortLabel: '5m' }
  if (seconds === 3600) return { label: '1 小时', shortLabel: '1h' }
  if (seconds % 3600 === 0) {
    const hours = seconds / 3600
    return { label: `${hours} 小时`, shortLabel: `${hours}h` }
  }
  if (seconds % 60 === 0) {
    const mins = seconds / 60
    return { label: `${mins} 分钟`, shortLabel: `${mins}m` }
  }
  return { label: `${seconds} 秒`, shortLabel: `${seconds}s` }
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
  none: '无推理',
  minimal: '极低',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '极高',
  max: '最大',
  unknown: '未标记',
}

export function formatReasoningEffortLabel(effort: string): string {
  const normalized = effort.trim().toLowerCase()
  return REASONING_EFFORT_LABELS[normalized] ?? effort
}

export function formatTurnStatus(status: string): {
  label: string
  tone: 'success' | 'danger' | 'warning' | 'neutral'
} {
  switch (status) {
    case 'completed':
      return { label: '已完成', tone: 'success' }
    case 'error':
      return { label: '错误', tone: 'danger' }
    case 'cancelled':
      return { label: '已取消', tone: 'neutral' }
    case 'max_steps':
      return { label: '达到上限', tone: 'warning' }
    default:
      return { label: status, tone: 'neutral' }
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

/** 浏览器时区，例如 `UTC+8`、`UTC-3:30`。 */
export function formatUtcOffset(date = new Date()): string {
  const minutes = -date.getTimezoneOffset()
  const abs = Math.abs(minutes)
  const rest = abs % 60
  return `UTC${minutes < 0 ? '-' : '+'}${Math.floor(abs / 60)}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`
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

export function formatLocalTimeHHmm(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${min}`
}

/** 浏览器相对 UTC 的有符号分钟偏移（UTC+8 为 +480，UTC-5 为 -300）。 */
export function getBrowserTzOffsetMinutes(date = new Date()): number {
  return -date.getTimezoneOffset()
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0.00'
  if (value < 0.01) return '<$0.01'
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatExactUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0.00'
  if (value < 0.01) return `$${value.toFixed(4)}`
  return formatUsd(value)
}

/** 格式化环比涨跌幅，例如 `+18.4%`、`-6.2%`、`0%`；昨日无基数时返回 `null`。 */
export function formatDeltaPercent(rate: number | null | undefined): string | null {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) {
    return null
  }
  const pct = rate * 100
  if (Math.abs(pct) < 0.05) return '0%'
  const abs = Math.abs(pct)
  const formatted =
    abs >= 100 ? String(Math.round(abs)) : abs < 1 ? abs.toFixed(2) : abs.toFixed(1)
  return `${pct > 0 ? '+' : '-'}${formatted}%`
}
