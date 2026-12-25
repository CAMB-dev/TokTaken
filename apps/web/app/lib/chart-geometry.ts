/**
 * 设计系统的图表几何工具（取自 md3-design-system/lib/chartGeometry.ts，仅保留用到的部分）。
 */

export type ChartPoint2D = [number, number]

export interface ChartAxisScale {
  top: number
  ticks: number[]
}

export function niceAxisStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1e-9)))
  const unit = rough / power
  return (
    (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) *
    power
  )
}

export function computeNiceYAxis(
  values: readonly number[],
  options: {
    kind?: 'line' | 'bar'
    percentage?: boolean
    minYAxisMax?: number
    maxYAxis?: number
  } = {},
): ChartAxisScale {
  const finite = values.filter(Number.isFinite)
  const dataPeak = finite.length ? Math.max(...finite) : 0
  const peak = Math.max(options.minYAxisMax ?? 1, dataPeak) || 1
  const step = niceAxisStep(peak / 4)
  let niceTop = Math.ceil(peak / step) * step
  if (options.maxYAxis !== undefined && dataPeak <= options.maxYAxis) {
    niceTop = Math.min(options.maxYAxis, niceTop)
  }
  const ticks: number[] = []
  for (let value = 0; value <= niceTop + step / 2; value += step) {
    const rounded = Number(value.toPrecision(12))
    if (options.maxYAxis !== undefined && dataPeak <= options.maxYAxis && rounded > options.maxYAxis) {
      break
    }
    ticks.push(rounded)
  }
  const paddedTop = dataPeak * 1.08
  let top =
    (options.kind ?? 'line') === 'line' && !options.percentage && paddedTop > niceTop
      ? paddedTop
      : niceTop
  if (options.maxYAxis !== undefined && dataPeak <= options.maxYAxis) {
    top = Math.min(options.maxYAxis, top)
  }
  return { top, ticks }
}

const moveTo = (x: number, y: number) => `M${x.toFixed(2)},${y.toFixed(2)}`

/** 单调三次插值：曲线不会越过数据点形成虚假的峰谷。 */
export function buildCurveCommands(
  points: readonly ChartPoint2D[],
  smooth: boolean,
): string[] {
  if (!points.length) return []
  if (!smooth || points.length < 3) {
    return points.map(([px, py], index) =>
      index ? `L${px.toFixed(2)},${py.toFixed(2)}` : moveTo(px, py),
    )
  }
  const slopes: number[] = []
  const spans: number[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const [x0, y0] = points[index]!
    const [x1, y1] = points[index + 1]!
    const dx = x1 - x0
    spans.push(dx)
    slopes.push(dx === 0 ? 0 : (y1 - y0) / dx)
  }
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0]!
    if (index === points.length - 1) return slopes[slopes.length - 1]!
    const before = slopes[index - 1]!
    const after = slopes[index]!
    return before * after <= 0 ? 0 : (before + after) / 2
  })
  for (let index = 0; index < slopes.length; index += 1) {
    const slope = slopes[index]!
    if (slope === 0) {
      tangents[index] = 0
      tangents[index + 1] = 0
      continue
    }
    const a = tangents[index]! / slope
    const b = tangents[index + 1]! / slope
    const length = Math.hypot(a, b)
    if (length > 3) {
      tangents[index] = (3 / length) * a * slope
      tangents[index + 1] = (3 / length) * b * slope
    }
  }
  const commands = [moveTo(...points[0]!)]
  for (let index = 0; index < slopes.length; index += 1) {
    const [x0, y0] = points[index]!
    const [x1, y1] = points[index + 1]!
    const third = spans[index]! / 3
    commands.push(
      `C${(x0 + third).toFixed(2)},${(y0 + tangents[index]! * third).toFixed(2)} ${(x1 - third).toFixed(2)},${(y1 - tangents[index + 1]! * third).toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`,
    )
  }
  return commands
}
