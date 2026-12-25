import type { ChartPoint2D } from '~/lib/chart-geometry'
import { buildCurveCommands } from '~/lib/chart-geometry'

export function easeOutCubic(progress: number): number {
  const t = Math.max(0, Math.min(1, progress))
  return 1 - (1 - t) ** 3
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * 将上一段数值序列按归一化横轴重采样到目标长度，使切换不同点数的时间范围
 * （如 7 天 ↔ 30 天 ↔ 24 小时）时折线也能平滑变形过渡。
 */
export function resampleNumericSeries(
  source: readonly number[],
  targetLength: number,
  fallback: number
): number[] {
  if (targetLength <= 0) return []
  if (source.length === 0) return Array<number>(targetLength).fill(fallback)
  if (source.length === targetLength) return [...source]
  if (source.length === 1) return Array<number>(targetLength).fill(source[0]!)
  if (targetLength === 1) return [source[source.length - 1]!]

  const result: number[] = []
  const maxSrc = source.length - 1
  const maxDst = targetLength - 1
  for (let i = 0; i < targetLength; i += 1) {
    const pos = (i / maxDst) * maxSrc
    const low = Math.floor(pos)
    const high = Math.min(maxSrc, low + 1)
    const frac = pos - low
    const v0 = source[low]!
    const v1 = source[high]!
    result.push(v0 + (v1 - v0) * frac)
  }
  return result
}

/** 根据像素坐标构建折线路径（直线段，无贝塞尔弯曲）。 */
export function buildStraightPolylinePath(
  xs: readonly number[],
  ys: readonly number[]
): string {
  const count = Math.min(xs.length, ys.length)
  if (count === 0) return ''
  const coords: ChartPoint2D[] = []
  for (let i = 0; i < count; i += 1) {
    coords.push([xs[i]!, ys[i]!])
  }
  return buildCurveCommands(coords, false).join('')
}

export function buildAreaFillPath(
  linePath: string,
  xs: readonly number[],
  baseline: number
): string {
  if (!linePath || xs.length < 2) return ''
  const firstX = xs[0]!
  const lastX = xs[xs.length - 1]!
  return `${linePath} L${lastX.toFixed(2)},${baseline.toFixed(2)} L${firstX.toFixed(2)},${baseline.toFixed(2)} Z`
}
