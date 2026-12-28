export type HeroMotifVariant = 'tokens' | 'active' | 'reasoning' | 'stack'

export type HeroMotionMode = 'intro' | 'replay'

export interface HeroMotifShapeSpec {
  blobW: number
  blobH: number
  finalW: number
  finalH: number
  blobRadius: string
  finalRadius: string
  finalRotate: number
  iconCounterRotate: number
  dotClass: string
  toneClass: string
}

export const HERO_MOTIF_SHAPE_SPECS: Record<HeroMotifVariant, HeroMotifShapeSpec> = {
  tokens: {
    blobW: 48,
    blobH: 48,
    finalW: 50,
    finalH: 30,
    blobRadius: '24px',
    finalRadius: '999px',
    finalRotate: 0,
    iconCounterRotate: 0,
    dotClass: 'bg-(--ds-series-1)',
    toneClass: 'ds-hero-motif--tokens',
  },
  active: {
    blobW: 40,
    blobH: 44,
    finalW: 36,
    finalH: 36,
    blobRadius: '46% 54% 52% 48% / 58% 42% 58% 42%',
    finalRadius: '50% 50% 50% 12%',
    finalRotate: -45,
    iconCounterRotate: 45,
    dotClass: 'bg-(--ds-series-6)',
    toneClass: 'ds-hero-motif--active',
  },
  reasoning: {
    blobW: 46,
    blobH: 46,
    finalW: 38,
    finalH: 38,
    blobRadius: '22px',
    finalRadius: '13px',
    finalRotate: -12,
    iconCounterRotate: 12,
    dotClass: 'bg-(--ds-series-7)',
    toneClass: 'ds-hero-motif--reasoning',
  },
  stack: {
    blobW: 48,
    blobH: 48,
    finalW: 44,
    finalH: 34,
    blobRadius: '24px',
    finalRadius: '12px 12px 16px 16px',
    finalRotate: 0,
    iconCounterRotate: 0,
    dotClass: 'bg-(--ds-series-5)',
    toneClass: 'ds-hero-motif--stack',
  },
}

export interface HeroMotifMotionState {
  spread: number
  scale: number
  morph: number
  blobAngleDeg: number
  iconReveal: number
  colorShift: number
}

export interface HeroMotionFrame {
  avatarScallop: number
  avatarAngleDeg: number
  ringOpacity: number
  ringScale: number
  motifs: [
    HeroMotifMotionState,
    HeroMotifMotionState,
    HeroMotifMotionState,
    HeroMotifMotionState,
  ]
  done: boolean
}

export interface HarmonicBlobOptions {
  lobes: number
  baseRadius: number
  amplitude: number
  angleDeg: number
  segments?: number
}

export const HERO_INTRO_DURATION_MS = 2200
export const HERO_REPLAY_RETRACT_MS = 420
export const HERO_REPLAY_PAUSE_MS = 220
export const HERO_REPLAY_OFFSET_MS = HERO_REPLAY_RETRACT_MS + HERO_REPLAY_PAUSE_MS
export const HERO_REPLAY_TOTAL_MS = HERO_REPLAY_OFFSET_MS + HERO_INTRO_DURATION_MS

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

export function easeInOutCubic(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

export function easeOutBack(t: number, overshoot = 1.4): number {
  const x = clamp01(t)
  const c3 = overshoot + 1
  return 1 + c3 * (x - 1) ** 3 + overshoot * (x - 1) ** 2
}

export function easeInBack(t: number, overshoot = 1.2): number {
  const x = clamp01(t)
  const c3 = overshoot + 1
  return c3 * x * x * x - overshoot * x * x
}

function windowProgress(elapsedMs: number, startMs: number, durationMs: number): number {
  if (durationMs <= 0) return elapsedMs >= startMs ? 1 : 0
  return clamp01((elapsedMs - startMs) / durationMs)
}

function fmt(n: number): string {
  return n.toFixed(4)
}

/**
 * Generates a C1-continuous closed SVG path in objectBoundingBox coordinates ([0, 1] x [0, 1])
 * for the polar harmonic curve `r(θ) = baseRadius + amplitude * cos(lobes * (θ - φ))`.
 * Uses exact analytic derivatives for Hermite cubic segments, yielding a true circle when
 * `amplitude === 0` and smooth organic M3 expressive blobs/scallops when `amplitude > 0`.
 */
export function buildHarmonicBlobPath(options: HarmonicBlobOptions): string {
  const { lobes, baseRadius, amplitude, angleDeg } = options
  const segments = options.segments ?? Math.max(12, lobes * 2)
  const phi = (angleDeg * Math.PI) / 180
  const dTheta = (Math.PI * 2) / segments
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
  let d = `M${fmt(first.x)} ${fmt(first.y)}`
  for (let i = 0; i < segments; i++) {
    const cur = points[i]!
    const next = points[(i + 1) % segments]!
    const c1x = cur.x + cur.dx * tangentScale
    const c1y = cur.y + cur.dy * tangentScale
    const c2x = next.x - next.dx * tangentScale
    const c2y = next.y - next.dy * tangentScale
    d += `C${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(next.x)} ${fmt(next.y)}`
  }
  return `${d}Z`
}

export function buildAvatarScallopPath(scallopDepth: number, angleDeg = -90): string {
  const depth = Math.max(0, scallopDepth)
  const baseRadius = lerp(0.494, 0.452, Math.min(1, depth))
  const amplitude = 0.045 * depth
  return buildHarmonicBlobPath({
    lobes: 10,
    baseRadius,
    amplitude,
    angleDeg,
    segments: 20,
  })
}

export function buildMotifClipPath(
  variant: HeroMotifVariant,
  morph: number,
  blobAngleDeg: number
): string | null {
  if (variant === 'active' || morph >= 0.995) return null

  const eased = easeInOutCubic(morph)
  if (variant === 'tokens') {
    return buildHarmonicBlobPath({
      lobes: 4,
      baseRadius: lerp(0.415, 0.72, eased),
      amplitude: lerp(0.082, 0, eased),
      angleDeg: blobAngleDeg,
      segments: 16,
    })
  }

  if (variant === 'reasoning') {
    return buildHarmonicBlobPath({
      lobes: 2,
      baseRadius: lerp(0.39, 0.72, eased),
      amplitude: lerp(0.102, 0, eased),
      angleDeg: blobAngleDeg,
      segments: 12,
    })
  }

  // 'stack' — 8-lobe starburst smoothly opening into the shield badge
  return buildHarmonicBlobPath({
    lobes: 8,
    baseRadius: lerp(0.425, 0.72, eased),
    amplitude: lerp(0.068, 0, eased),
    angleDeg: blobAngleDeg,
    segments: 16,
  })
}

export function createSettledHeroFrame(): HeroMotionFrame {
  const settledMotif: HeroMotifMotionState = {
    spread: 1,
    scale: 1,
    morph: 1,
    blobAngleDeg: 0,
    iconReveal: 1,
    colorShift: 1,
  }
  return {
    avatarScallop: 1,
    avatarAngleDeg: 0,
    ringOpacity: 0,
    ringScale: 0.94,
    motifs: [settledMotif, settledMotif, settledMotif, settledMotif],
    done: true,
  }
}

const FAN_STARTS_MS: readonly [number, number, number, number] = [130, 175, 175, 130]
const MORPH_STARTS_MS: readonly [number, number, number, number] = [960, 1085, 1210, 1335]
const BLOB_SPIN_DELTAS: readonly [number, number, number, number] = [52, -38, 64, -56]

function evaluateIntroFrame(elapsedMs: number): HeroMotionFrame {
  const ringFadeOut = windowProgress(elapsedMs, 300, 360)
  const ringOpacity = 1 - easeOutCubic(ringFadeOut)
  const ringScale = lerp(1, 0.94, easeOutCubic(ringFadeOut))

  const bloomT = windowProgress(elapsedMs, 340, 760)
  const avatarScallop = Math.max(0, easeOutBack(bloomT, 0.55))
  const spinT = windowProgress(elapsedMs, 320, 1450)
  const avatarAngleDeg = lerp(-36, 0, easeOutCubic(spinT))

  const motifs = ([0, 1, 2, 3] as const).map((index): HeroMotifMotionState => {
    const fanT = windowProgress(elapsedMs, FAN_STARTS_MS[index], 580)
    const spread = fanT <= 0 ? 0 : easeOutBack(fanT, 1.25)
    const scale = fanT <= 0 ? 0.14 : lerp(0.14, 1, easeOutBack(fanT, 1.35))

    const morphStart = MORPH_STARTS_MS[index]
    const morphT = windowProgress(elapsedMs, morphStart, 420)
    const morph = easeInOutCubic(morphT)

    const spinPhase = windowProgress(elapsedMs, FAN_STARTS_MS[index], morphStart + 260 - FAN_STARTS_MS[index])
    const blobAngleDeg = lerp(-BLOB_SPIN_DELTAS[index], 0, easeOutCubic(spinPhase))

    const iconT = windowProgress(elapsedMs, morphStart + 130, 360)
    const iconReveal = iconT <= 0 ? 0 : easeOutBack(iconT, 1.55)

    const colorT = windowProgress(elapsedMs, morphStart + 40, 340)
    const colorShift = easeInOutCubic(colorT)

    return {
      spread,
      scale,
      morph,
      blobAngleDeg,
      iconReveal,
      colorShift,
    }
  }) as HeroMotionFrame['motifs']

  return {
    avatarScallop,
    avatarAngleDeg,
    ringOpacity,
    ringScale,
    motifs,
    done: elapsedMs >= HERO_INTRO_DURATION_MS,
  }
}

export function computeHeroMotionFrame(elapsedMs: number, mode: HeroMotionMode): HeroMotionFrame {
  if (mode === 'intro') {
    return evaluateIntroFrame(elapsedMs)
  }

  // Phase 1 of replay: retract badges behind avatar, un-scallop to circle, illuminate spectrum ring
  if (elapsedMs < HERO_REPLAY_RETRACT_MS) {
    const retractT = windowProgress(elapsedMs, 0, HERO_REPLAY_RETRACT_MS)
    const easedRetract = easeInBack(retractT, 0.9)
    const iconFade = 1 - easeOutCubic(windowProgress(elapsedMs, 0, 160))
    const unScallop = 1 - easeInOutCubic(windowProgress(elapsedMs, 60, 340))
    const ringIn = easeOutCubic(windowProgress(elapsedMs, 220, 200))

    const retractedMotif: HeroMotifMotionState = {
      spread: clamp01(1 - easedRetract),
      scale: lerp(1, 0.14, clamp01(easedRetract)),
      morph: lerp(1, 0.45, retractT),
      blobAngleDeg: lerp(0, -18, retractT),
      iconReveal: iconFade,
      colorShift: 1,
    }

    return {
      avatarScallop: unScallop,
      avatarAngleDeg: lerp(0, -36, easeInOutCubic(retractT)),
      ringOpacity: ringIn,
      ringScale: lerp(0.92, 1, ringIn),
      motifs: [retractedMotif, retractedMotif, retractedMotif, retractedMotif],
      done: false,
    }
  }

  // Brief circle + spectrum ring beat before re-blooming
  if (elapsedMs < HERO_REPLAY_OFFSET_MS) {
    const hiddenMotif: HeroMotifMotionState = {
      spread: 0,
      scale: 0.14,
      morph: 0,
      blobAngleDeg: 0,
      iconReveal: 0,
      colorShift: 0,
    }
    return {
      avatarScallop: 0,
      avatarAngleDeg: -36,
      ringOpacity: 1,
      ringScale: 1,
      motifs: [hiddenMotif, hiddenMotif, hiddenMotif, hiddenMotif],
      done: false,
    }
  }

  return evaluateIntroFrame(elapsedMs - HERO_REPLAY_OFFSET_MS)
}
