export type HeroMotifVariant = 'tokens' | 'active' | 'reasoning' | 'stack'

export type HeroMotionMode = 'intro' | 'replay'

export type HeroMotionPhase =
  | 'prep'
  | 'bloom'
  | 'morph'
  | 'showcase'
  | 'retract'
  | 'ring'
  | 'resting'

export interface HeroMotifMetaSpec {
  dotClass: string
  iconOffsetY: number
  gradientStops: readonly [string, string]
  warmGradientStops?: readonly [string, string]
}

export const HERO_MOTIF_META_SPECS: Record<HeroMotifVariant, HeroMotifMetaSpec> = {
  tokens: {
    dotClass: 'bg-(--ds-series-1)',
    iconOffsetY: 0,
    gradientStops: ['var(--ds-series-1-mid)', 'var(--md-sys-color-primary)'],
  },
  active: {
    dotClass: 'bg-(--ds-series-6)',
    iconOffsetY: -2.5,
    gradientStops: ['var(--ds-tone-green)', 'var(--ds-series-6)'],
  },
  reasoning: {
    dotClass: 'bg-(--ds-series-7)',
    iconOffsetY: 0,
    gradientStops: ['var(--ds-tone-purple)', 'var(--ds-series-7)'],
    warmGradientStops: ['var(--ds-tone-yellow)', 'var(--ds-series-4)'],
  },
  stack: {
    dotClass: 'bg-(--ds-series-5)',
    iconOffsetY: 0,
    gradientStops: ['var(--ds-series-5)', 'var(--ds-series-8)'],
  },
}

export interface HeroMotifMotionState {
  spread: number
  scale: number
  opacity: number
  morph: number
  blobAngleDeg: number
  iconReveal: number
  colorShift: number
  floatY: number
}

export interface HeroMotionFrame {
  phase: HeroMotionPhase
  avatarScallop: number
  avatarAngleDeg: number
  ringOpacity: number
  ringScale: number
  ringAngleDeg: number
  motifs: [
    HeroMotifMotionState,
    HeroMotifMotionState,
    HeroMotifMotionState,
    HeroMotifMotionState,
  ]
  interactive: boolean
  resting: boolean
}

export interface HarmonicBlobOptions {
  lobes: number
  baseRadius: number
  amplitude: number
  angleDeg: number
  segments?: number
}

// 5-act timeline milestones (ms, measured in core sequence time)
export const HERO_REPLAY_PREP_MS = 220
export const HERO_SHOWCASE_START_MS = 2480
export const HERO_SHOWCASE_END_MS = 4080
export const HERO_INTRO_DURATION_MS = 5180
export const HERO_REPLAY_TOTAL_MS = HERO_REPLAY_PREP_MS + HERO_INTRO_DURATION_MS

const SVG_CENTER = 32
const CONTOUR_SAMPLES = 64
const TWO_PI = Math.PI * 2
const DEG_TO_RAD = Math.PI / 180

const FAN_STARTS_MS: readonly [number, number, number, number] = [120, 215, 215, 120]
const FAN_DURATION_MS = 680

const MORPH_STARTS_MS: readonly [number, number, number, number] = [1460, 1595, 1730, 1865]
const MORPH_DURATIONS_MS: readonly [number, number, number, number] = [460, 460, 480, 460]

const RETRACT_STARTS_MS: readonly [number, number, number, number] = [4115, 4060, 4060, 4115]
const RETRACT_DURATIONS_MS: readonly [number, number, number, number] = [510, 475, 475, 510]

// Teardrop geometry constants (centered visually around (0, 0), height 46px, width 37px)
const TEARDROP_TOP_CY = -4.5
const TEARDROP_TOP_R = 18.5
const TEARDROP_TIP_CY = 19.5
const TEARDROP_TIP_R = 3.5
const TEARDROP_CENTER_DIST = TEARDROP_TIP_CY - TEARDROP_TOP_CY
const TEARDROP_SIN_A = (TEARDROP_TOP_R - TEARDROP_TIP_R) / TEARDROP_CENTER_DIST
const TEARDROP_COS_A = Math.sqrt(1 - TEARDROP_SIN_A * TEARDROP_SIN_A)
const TEARDROP_T1_Y = TEARDROP_TOP_CY + TEARDROP_TOP_R * TEARDROP_SIN_A
const TEARDROP_T2_Y = TEARDROP_TIP_CY + TEARDROP_TIP_R * TEARDROP_SIN_A

export function clamp01(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t)
  return 1 - (1 - x) ** 3
}

export function easeInCubic(t: number): number {
  const x = clamp01(t)
  return x * x * x
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

export function easeOutBack(t: number, overshoot = 1.4): number {
  const x = clamp01(t)
  const c3 = overshoot + 1
  return 1 + c3 * (x - 1) ** 3 + overshoot * (x - 1) ** 2
}

export function easeInBack(t: number, overshoot = 0.72): number {
  const x = clamp01(t)
  const c3 = overshoot + 1
  return c3 * x * x * x - overshoot * x * x
}

function windowProgress(elapsedMs: number, startMs: number, durationMs: number): number {
  if (durationMs <= 0) return elapsedMs >= startMs ? 1 : 0
  return clamp01((elapsedMs - startMs) / durationMs)
}

function fmt4(n: number): string {
  return n.toFixed(4)
}

function fmt2(n: number): string {
  return n.toFixed(2)
}

/**
 * Generates a C1-continuous closed SVG path in objectBoundingBox coordinates ([0, 1] x [0, 1])
 * for the polar harmonic curve `r(θ) = baseRadius + amplitude * cos(lobes * (θ - φ))`.
 * Uses exact analytic derivatives for Hermite cubic segments, yielding a true circle when
 * `amplitude === 0` and smooth organic M3 expressive scallops when `amplitude > 0`.
 */
export function buildHarmonicBlobPath(options: HarmonicBlobOptions): string {
  const { lobes, baseRadius, amplitude, angleDeg } = options
  const segments = options.segments ?? Math.max(12, lobes * 2)
  const phi = angleDeg * DEG_TO_RAD
  const dTheta = TWO_PI / segments
  const tangentScale = dTheta / 3

  const points: Array<{ x: number; y: number; dx: number; dy: number }> = []
  for (let i = 0; i < segments; i++) {
    const theta = phi + i * dTheta
    const harmonic = lobes * (theta - phi)
    const r = baseRadius + amplitude * Math.cos(harmonic)
    const dr = -amplitude * lobes * Math.sin(harmonic)
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    points.push({
      x: 0.5 + r * cos,
      y: 0.5 + r * sin,
      dx: dr * cos - r * sin,
      dy: dr * sin + r * cos,
    })
  }

  const first = points[0]!
  let d = `M${fmt4(first.x)} ${fmt4(first.y)}`
  for (let i = 0; i < segments; i++) {
    const cur = points[i]!
    const next = points[(i + 1) % segments]!
    const c1x = cur.x + cur.dx * tangentScale
    const c1y = cur.y + cur.dy * tangentScale
    const c2x = next.x - next.dx * tangentScale
    const c2y = next.y - next.dy * tangentScale
    d += `C${fmt4(c1x)} ${fmt4(c1y)} ${fmt4(c2x)} ${fmt4(c2y)} ${fmt4(next.x)} ${fmt4(next.y)}`
  }
  return `${d}Z`
}

export function buildAvatarScallopPath(scallopDepth: number, angleDeg = -90): string {
  const depth = Math.max(0, scallopDepth)
  const baseRadius = lerp(0.5, 0.452, Math.min(1, depth))
  const amplitude = 0.045 * depth
  return buildHarmonicBlobPath({
    lobes: 10,
    baseRadius,
    amplitude,
    angleDeg,
    segments: 20,
  })
}

/**
 * Closed-form polar radius of a centered rounded rectangle (optionally with different
 * top and bottom corner radii) along ray angle `theta`.
 */
function roundedRectPolarRadius(
  theta: number,
  halfW: number,
  halfH: number,
  topCornerR: number,
  bottomCornerR = topCornerR
): number {
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const ux = Math.abs(cos)
  const uy = Math.abs(sin)
  const rc = Math.min(halfW, halfH, sin >= 0 ? bottomCornerR : topCornerR)
  const ix = halfW - rc
  const iy = halfH - rc

  if (ux > 1e-6) {
    const tx = halfW / ux
    if (tx * uy <= iy + 1e-6) return tx
  }
  if (uy > 1e-6) {
    const ty = halfH / uy
    if (ty * ux <= ix + 1e-6) return ty
  }

  const b = ix * ux + iy * uy
  const c = ix * ix + iy * iy - rc * rc
  const disc = Math.max(0, b * b - c)
  return b + Math.sqrt(disc)
}

/**
 * Closed-form C1-smooth polar radius of a vertically oriented teardrop / pin
 * (circular upper lobe + external tangent flanks + rounded bottom tip at +90°).
 */
function teardropPolarRadius(theta: number): number {
  const ux = Math.abs(Math.cos(theta))
  const uy = Math.sin(theta)

  // Upper circle: x^2 + (y - cy)^2 = R^2
  const bTop = TEARDROP_TOP_CY * uy
  const cTop = TEARDROP_TOP_CY * TEARDROP_TOP_CY - TEARDROP_TOP_R * TEARDROP_TOP_R
  const rTop = bTop + Math.sqrt(Math.max(0, bTop * bTop - cTop))
  if (rTop * uy <= TEARDROP_T1_Y + 1e-5) {
    return rTop
  }

  // External tangent flank: ux * cosA + (y - topCy) * sinA = topR
  const denom = ux * TEARDROP_COS_A + uy * TEARDROP_SIN_A
  if (denom > 1e-6) {
    const rTan = (TEARDROP_TOP_R + TEARDROP_TOP_CY * TEARDROP_SIN_A) / denom
    const yTan = rTan * uy
    if (yTan >= TEARDROP_T1_Y - 1e-5 && yTan <= TEARDROP_T2_Y + 1e-5) {
      return rTan
    }
  }

  // Bottom rounded tip circle: x^2 + (y - tipCy)^2 = rTip^2
  const bTip = TEARDROP_TIP_CY * uy
  const cTip = TEARDROP_TIP_CY * TEARDROP_TIP_CY - TEARDROP_TIP_R * TEARDROP_TIP_R
  return bTip + Math.sqrt(Math.max(0, bTip * bTip - cTip))
}

function sampleMotifRadius(
  variant: HeroMotifVariant,
  theta: number,
  morph: number,
  blobAngleRad: number
): number {
  if (variant === 'tokens') {
    const blobR = 23.0 + 5.2 * Math.cos(4 * (theta - blobAngleRad))
    // Subtle liquid tilt as the 4-lobe clover melts into the horizontal capsule
    const midTiltRad = -14 * Math.sin(Math.PI * morph) * DEG_TO_RAD
    const finalR = roundedRectPolarRadius(theta - midTiltRad, 27, 17, 17)
    return lerp(blobR, finalR, morph)
  }

  if (variant === 'active') {
    // Rotating rounded pebble (vertical at angle 0, horizontal at -90°) morphing into teardrop pin
    const blobR = roundedRectPolarRadius(theta - blobAngleRad, 17.5, 24.5, 17.5)
    const finalR = teardropPolarRadius(theta)
    return lerp(blobR, finalR, morph)
  }

  if (variant === 'reasoning') {
    // Rotating figure-8 peanut morphing into tilted rounded AI squircle
    const blobR = 20.8 + 7.4 * Math.cos(2 * (theta - blobAngleRad))
    const finalTiltRad = -12 * DEG_TO_RAD
    const finalR = roundedRectPolarRadius(theta - finalTiltRad, 19.5, 19.5, 8.8)
    return lerp(blobR, finalR, morph)
  }

  // 'stack': 10-lobe scalloped starburst morphing into soft rounded shield/envelope badge
  const blobR = 23.8 + 4.4 * Math.cos(10 * (theta - blobAngleRad))
  const finalR = roundedRectPolarRadius(theta, 24, 19, 11, 16)
  return lerp(blobR, finalR, morph)
}

/**
 * Generates a 64-point C1-continuous closed SVG path in 64x64 viewBox coordinates
 * using Catmull-Rom to cubic Bezier conversion. Because every initial blob and final
 * icon shares the exact same angular sample grid, morphing across [0, 1] is 100%
 * liquid with zero border-radius or clip-path snapping.
 */
export function buildMorphingMotifPath(
  variant: HeroMotifVariant,
  morph: number,
  blobAngleDeg: number
): string {
  const m = clamp01(morph)
  const blobAngleRad = blobAngleDeg * DEG_TO_RAD
  const xs = new Array<number>(CONTOUR_SAMPLES)
  const ys = new Array<number>(CONTOUR_SAMPLES)

  for (let i = 0; i < CONTOUR_SAMPLES; i++) {
    const theta = (i / CONTOUR_SAMPLES) * TWO_PI
    const r = sampleMotifRadius(variant, theta, m, blobAngleRad)
    xs[i] = SVG_CENTER + r * Math.cos(theta)
    ys[i] = SVG_CENTER + r * Math.sin(theta)
  }

  let d = `M${fmt2(xs[0]!)} ${fmt2(ys[0]!)}`
  for (let i = 0; i < CONTOUR_SAMPLES; i++) {
    const i0 = (i - 1 + CONTOUR_SAMPLES) % CONTOUR_SAMPLES
    const i1 = i
    const i2 = (i + 1) % CONTOUR_SAMPLES
    const i3 = (i + 2) % CONTOUR_SAMPLES

    const c1x = xs[i1]! + (xs[i2]! - xs[i0]!) / 6
    const c1y = ys[i1]! + (ys[i2]! - ys[i0]!) / 6
    const c2x = xs[i2]! - (xs[i3]! - xs[i1]!) / 6
    const c2y = ys[i2]! - (ys[i3]! - ys[i1]!) / 6

    d += `C${fmt2(c1x)} ${fmt2(c1y)} ${fmt2(c2x)} ${fmt2(c2y)} ${fmt2(xs[i2]!)} ${fmt2(ys[i2]!)}`
  }
  return `${d}Z`
}

function createHiddenMotif(): HeroMotifMotionState {
  return {
    spread: 0,
    scale: 0.25,
    opacity: 0,
    morph: 0,
    blobAngleDeg: 0,
    iconReveal: 0,
    colorShift: 0,
    floatY: 0,
  }
}

export function createRestingHeroFrame(): HeroMotionFrame {
  const hidden = createHiddenMotif()
  return {
    phase: 'resting',
    avatarScallop: 0,
    avatarAngleDeg: 0,
    ringOpacity: 1,
    ringScale: 1,
    ringAngleDeg: 0,
    motifs: [hidden, hidden, hidden, hidden],
    interactive: false,
    resting: true,
  }
}

function computeBlobAngle(index: number, elapsedMs: number): number {
  const startMs = FAN_STARTS_MS[index]!
  const endMs = MORPH_STARTS_MS[index]! + MORPH_DURATIONS_MS[index]! * 0.72
  const spinT = easeOutCubic(windowProgress(elapsedMs, startMs, endMs - startMs))

  if (index === 0) return lerp(-56, 8, spinT)
  if (index === 1) return lerp(-102, 0, spinT)
  if (index === 2) return lerp(56, -12, spinT)
  return lerp(48, 0, spinT)
}

function resolvePhase(elapsedMs: number): HeroMotionPhase {
  if (elapsedMs < MORPH_STARTS_MS[0]) return 'bloom'
  if (elapsedMs < HERO_SHOWCASE_START_MS) return 'morph'
  if (elapsedMs < HERO_SHOWCASE_END_MS) return 'showcase'
  if (elapsedMs < 4780) return 'retract'
  if (elapsedMs < HERO_INTRO_DURATION_MS) return 'ring'
  return 'resting'
}

function evaluateCoreFrame(elapsedMs: number, breatheMs: number): HeroMotionFrame {
  if (elapsedMs >= HERO_INTRO_DURATION_MS) {
    return createRestingHeroFrame()
  }

  const phase = resolvePhase(elapsedMs)

  // Avatar 10-lobe scallop: stays circular while blobs shoot out, blooms smoothly,
  // gently drifts during showcase, then un-blooms cleanly back to a crisp circle.
  const bloomT = windowProgress(elapsedMs, 380, 780)
  const unScallopT = windowProgress(elapsedMs, 4260, 500)
  const bloomDepth = bloomT <= 0 ? 0 : Math.max(0, easeOutBack(bloomT, 0.52))
  const avatarScallop = bloomDepth * (1 - easeInOutCubic(unScallopT))

  const spinInT = windowProgress(elapsedMs, 360, 1400)
  const driftT = windowProgress(elapsedMs, 1760, 2320)
  const unwindT = windowProgress(elapsedMs, 4240, 520)
  const baseAvatarAngle = lerp(-28, 12, easeOutCubic(spinInT)) + lerp(0, 10, driftT)
  const avatarAngleDeg = lerp(baseAvatarAngle, 0, easeInOutCubic(unwindT))

  // Luminous spectrum ring blooms after the avatar settles back into a crisp circle
  const ringInT = windowProgress(elapsedMs, 4810, 370)
  const ringOpacity = easeOutCubic(ringInT)
  const ringScale = ringInT <= 0 ? 0.92 : lerp(0.92, 1, easeOutBack(ringInT, 0.65))
  const ringAngleDeg = lerp(-36, 0, easeOutCubic(ringInT))

  // Subtle vertical breathing envelope during showcase hold
  const breatheEnvIn = easeInOutCubic(windowProgress(elapsedMs, HERO_SHOWCASE_START_MS - 120, 320))
  const breatheEnvOut = 1 - easeInOutCubic(windowProgress(elapsedMs, HERO_SHOWCASE_END_MS - 260, 260))
  const breatheEnv = breatheEnvIn * breatheEnvOut

  const motifs = ([0, 1, 2, 3] as const).map((index): HeroMotifMotionState => {
    const fanT = windowProgress(elapsedMs, FAN_STARTS_MS[index], FAN_DURATION_MS)
    const fanSpread = fanT <= 0 ? 0 : easeOutBack(fanT, 1.32)
    const fanScale = fanT <= 0 ? 0.22 : lerp(0.22, 1, easeOutBack(fanT, 1.38))

    const morphStart = MORPH_STARTS_MS[index]
    const morphDur = MORPH_DURATIONS_MS[index]
    const morphT = windowProgress(elapsedMs, morphStart, morphDur)
    const morph = easeInOutCubic(morphT)

    // Subtle anticipation-and-pop scale pulse as each blob snaps into its final icon
    const morphPulse =
      morphT > 0 && morphT < 1
        ? 1 - 0.055 * Math.sin(Math.PI * morphT) + 0.05 * Math.sin(Math.PI * Math.max(0, (morphT - 0.48) / 0.52))
        : 1

    const iconInT = windowProgress(elapsedMs, morphStart + morphDur * 0.34, 340)
    const iconIn = iconInT <= 0 ? 0 : easeOutBack(iconInT, 1.6)

    const colorT = windowProgress(elapsedMs, morphStart + morphDur * 0.14, morphDur * 0.72)
    const colorShift = easeInOutCubic(colorT)

    // Act 4: Graceful retract with subtle outward anticipation pull-in behind avatar
    const retractT = windowProgress(elapsedMs, RETRACT_STARTS_MS[index], RETRACT_DURATIONS_MS[index])
    const retractPull = easeInBack(retractT, 0.72)
    const retractScale = lerp(1, 0.42, easeInCubic(retractT))
    const iconOut = 1 - easeInCubic(windowProgress(elapsedMs, RETRACT_STARTS_MS[index] + 240, 220))

    const spread = retractT > 0 ? Math.max(0, 1 - retractPull) : fanSpread
    const scale = fanScale * morphPulse * retractScale
    const opacity = clamp01((spread - 0.08) / 0.14)
    const iconReveal = Math.max(0, iconIn * iconOut)

    const floatPhase = (breatheMs / 1000) * 2.2 + index * 1.15
    const floatY = Math.sin(floatPhase) * 1.8 * breatheEnv

    return {
      spread,
      scale,
      opacity,
      morph,
      blobAngleDeg: computeBlobAngle(index, elapsedMs),
      iconReveal,
      colorShift,
      floatY,
    }
  }) as HeroMotionFrame['motifs']

  return {
    phase,
    avatarScallop,
    avatarAngleDeg,
    ringOpacity,
    ringScale,
    ringAngleDeg,
    motifs,
    interactive: phase === 'showcase',
    resting: false,
  }
}

export function computeHeroMotionFrame(
  elapsedMs: number,
  mode: HeroMotionMode,
  breatheMs = 0
): HeroMotionFrame {
  if (mode === 'intro') {
    return evaluateCoreFrame(elapsedMs, breatheMs)
  }

  // Replay pre-act: contract & fade out the resting spectrum ring before bursting out
  if (elapsedMs < HERO_REPLAY_PREP_MS) {
    const prepT = easeInCubic(windowProgress(elapsedMs, 0, HERO_REPLAY_PREP_MS))
    const hidden = createHiddenMotif()
    return {
      phase: 'prep',
      avatarScallop: 0,
      avatarAngleDeg: 0,
      ringOpacity: 1 - prepT,
      ringScale: lerp(1, 0.9, prepT),
      ringAngleDeg: lerp(0, 24, prepT),
      motifs: [hidden, hidden, hidden, hidden],
      interactive: false,
      resting: false,
    }
  }

  return evaluateCoreFrame(elapsedMs - HERO_REPLAY_PREP_MS, breatheMs)
}
