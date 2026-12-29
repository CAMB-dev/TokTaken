export type PublicHeroBackdropShapeKind =
  | 'double-pill'
  | 'faceted-pill'
  | 'triangle'
  | 'squircle'
  | 'sparkle'
  | 'circle'
  | 'mini-pill'
  | 'dot-grid'

export type PublicHeroBackdropTone =
  | 'blue'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'coral'
  | 'neutral'

export type PublicHeroBackdropVariant = 'profile' | 'leaderboard'

export type PublicHeroBackdropMotion =
  | {
      /** Smooth circular/elliptical ring via 90°-phase-locked harmonic sine waves */
      kind: 'orbit'
      radiusX: number
      radiusY: number
      /** Half-cycle period (s); full circular loop takes 2 * halfPeriodSec */
      halfPeriodSec: number
      /** Negative phase start (s) */
      delaySec: number
      direction: 'cw' | 'ccw'
    }
  | {
      /** Smooth kink-free shallow parabolic arc via 2:1 harmonic sine waves (x = -L cos ωt, y = -B cos 2ωt) */
      kind: 'arc'
      /** Heading angle of the shallow arc axis (deg) */
      angleDeg: number
      /** Half-chord travel along axis (px) */
      chordHalf: number
      /** Half-bow perpendicular to chord (px, total bow height = 2 * bowHalf) */
      bowHalf: number
      /** One-way glide duration (s) */
      periodSec: number
      /** Negative phase start (s) */
      delaySec: number
    }
  | {
      /** Gentle buoyant harmonic drift */
      kind: 'curve'
      driftX: number
      driftY: number
      periodXSec: number
      periodYSec: number
      delayXSec: number
      delayYSec: number
    }

export type PublicHeroBackdropRotation =
  | {
      mode: 'none'
    }
  | {
      mode: 'rock'
      /** Gentle breathing tilt half-amplitude (deg) around baseRotateDeg */
      rockDeg: number
      periodSec: number
      delaySec: number
    }
  | {
      mode: 'spin'
      /** Slow continuous 360° full-revolution period (s), never reverses */
      periodSec: number
      delaySec: number
      direction: 'normal' | 'reverse'
    }

export interface PublicHeroBackdropAccent {
  id: string
  shape: PublicHeroBackdropShapeKind
  tone: PublicHeroBackdropTone
  /** Responsive positioning classes inside the 100svh centered frame */
  positionClass: string
  /** Responsive visibility class (mobile keeps only 4 Hero corners; lower flanks appear >= xl) */
  visibilityClass: string
  width: number
  height: number
  baseRotateDeg: number
  opacity: number
  motion: PublicHeroBackdropMotion
  rotation: PublicHeroBackdropRotation
  /** Subtle extra horizontal drift (px) per 1px of window scrollY */
  scrollFactorX: number
  /** Layered extra upward displacement (px) per 1px of window scrollY */
  scrollFactorY: number
  /** Subtle extra rotation (deg) per 1px of window scrollY */
  scrollRotateDeg: number
}

const PROFILE_ACCENTS: readonly PublicHeroBackdropAccent[] = [
  /* ── Left 6 Shapes (Hero outer + inner red-box + 100svh side gutter) ── */
  {
    /* Featured mover #1: wide sweeping shallow arc */
    id: 'p-yellow-double',
    shape: 'double-pill',
    tone: 'yellow',
    positionClass:
      'left-[5%] top-[88px] sm:left-[5%] sm:top-[94px] min-[1400px]:left-[5.5%] 2xl:left-[6.5%]',
    visibilityClass: 'block',
    width: 60,
    height: 29,
    baseRotateDeg: -30,
    opacity: 0.9,
    motion: {
      kind: 'arc',
      angleDeg: -22,
      chordHalf: 32,
      bowHalf: 7,
      periodSec: 8.4,
      delaySec: -2.0,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 5,
      periodSec: 8.4,
      delaySec: -2.0,
    },
    scrollFactorX: -0.02,
    scrollFactorY: -0.44,
    scrollRotateDeg: -0.04,
  },
  {
    id: 'p-blue-faceted-inner-l',
    shape: 'faceted-pill',
    tone: 'blue',
    positionClass: 'left-[25%] top-[102px] xl:left-[28%] min-[1400px]:left-[30%] 2xl:left-[32.5%]',
    visibilityClass: 'hidden lg:block',
    width: 54,
    height: 26,
    baseRotateDeg: -18,
    opacity: 0.36,
    motion: {
      kind: 'curve',
      driftX: 4,
      driftY: 8,
      periodXSec: 9.2,
      periodYSec: 7.8,
      delayXSec: -2.2,
      delayYSec: -4.1,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 3,
      periodSec: 7.8,
      delaySec: -4.1,
    },
    scrollFactorX: -0.015,
    scrollFactorY: -0.36,
    scrollRotateDeg: -0.03,
  },
  {
    id: 'p-green-double',
    shape: 'double-pill',
    tone: 'green',
    positionClass:
      'left-[8.5%] top-[238px] xl:left-[11%] min-[1400px]:left-[12.5%] 2xl:left-[14.5%]',
    visibilityClass: 'hidden sm:block',
    width: 56,
    height: 27,
    baseRotateDeg: 34,
    opacity: 0.38,
    motion: {
      kind: 'curve',
      driftX: 5,
      driftY: 8,
      periodXSec: 9.6,
      periodYSec: 8.4,
      delayXSec: -4.4,
      delayYSec: -1.8,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 3.5,
      periodSec: 8.4,
      delaySec: -1.8,
    },
    scrollFactorX: -0.015,
    scrollFactorY: -0.32,
    scrollRotateDeg: 0.035,
  },
  {
    id: 'p-coral-tri-inner-l',
    shape: 'triangle',
    tone: 'coral',
    positionClass:
      'left-[4%] top-[292px] sm:left-[22.5%] sm:top-[286px] xl:left-[26%] min-[1400px]:left-[28.5%] 2xl:left-[31%]',
    visibilityClass: 'block',
    width: 32,
    height: 32,
    baseRotateDeg: -16,
    opacity: 0.85,
    motion: {
      kind: 'curve',
      driftX: 5,
      driftY: 9,
      periodXSec: 9.0,
      periodYSec: 7.6,
      delayXSec: -2.6,
      delayYSec: -5.4,
    },
    rotation: {
      mode: 'spin',
      periodSec: 34,
      delaySec: -9,
      direction: 'reverse',
    },
    scrollFactorX: 0.015,
    scrollFactorY: -0.3,
    scrollRotateDeg: -0.05,
  },
  {
    id: 'p-dot-grid-mid-l',
    shape: 'dot-grid',
    tone: 'neutral',
    positionClass: 'left-[3%] top-[53%] min-[1400px]:left-[5.2%] 2xl:left-[7.8%]',
    visibilityClass: 'hidden xl:block',
    width: 48,
    height: 48,
    baseRotateDeg: 0,
    opacity: 0.42,
    motion: {
      kind: 'curve',
      driftX: 2,
      driftY: 6,
      periodXSec: 10.4,
      periodYSec: 8.8,
      delayXSec: -3.2,
      delayYSec: -6.0,
    },
    rotation: {
      mode: 'none',
    },
    scrollFactorX: -0.01,
    scrollFactorY: -0.22,
    scrollRotateDeg: 0.01,
  },
  {
    /* Featured mover #3: wide sweeping arc + smooth continuous spin */
    id: 'p-purple-sparkle-low-l',
    shape: 'sparkle',
    tone: 'purple',
    positionClass: 'left-[4.5%] top-[78%] min-[1400px]:left-[6.2%] 2xl:left-[8.8%]',
    visibilityClass: 'hidden xl:block',
    width: 38,
    height: 38,
    baseRotateDeg: -8,
    opacity: 0.82,
    motion: {
      kind: 'arc',
      angleDeg: -32,
      chordHalf: 30,
      bowHalf: 8,
      periodSec: 8.2,
      delaySec: -3.7,
    },
    rotation: {
      mode: 'spin',
      periodSec: 30,
      delaySec: -7,
      direction: 'normal',
    },
    scrollFactorX: -0.02,
    scrollFactorY: -0.46,
    scrollRotateDeg: -0.05,
  },

  /* ── Right 6 Shapes (Asymmetric staggered rhythm across Hero + 100svh gutter) ── */
  {
    id: 'p-green-tri-inner-r',
    shape: 'triangle',
    tone: 'green',
    positionClass:
      'right-[27.5%] top-[86px] xl:right-[30.5%] min-[1400px]:right-[32.5%] 2xl:right-[34.5%]',
    visibilityClass: 'hidden lg:block',
    width: 30,
    height: 30,
    baseRotateDeg: 20,
    opacity: 0.38,
    motion: {
      kind: 'curve',
      driftX: 4,
      driftY: 8,
      periodXSec: 9.4,
      periodYSec: 8.0,
      delayXSec: -3.0,
      delayYSec: -5.8,
    },
    rotation: {
      mode: 'spin',
      periodSec: 38,
      delaySec: -13,
      direction: 'normal',
    },
    scrollFactorX: -0.015,
    scrollFactorY: -0.28,
    scrollRotateDeg: 0.045,
  },
  {
    /* Featured mover #2: large graceful elliptical orbit */
    id: 'p-blue-faceted-top-r',
    shape: 'faceted-pill',
    tone: 'blue',
    positionClass:
      'right-[5%] top-[108px] sm:right-[5.5%] sm:top-[128px] min-[1400px]:right-[6%] 2xl:right-[6.8%]',
    visibilityClass: 'block',
    width: 62,
    height: 30,
    baseRotateDeg: -12,
    opacity: 0.88,
    motion: {
      kind: 'orbit',
      radiusX: 26,
      radiusY: 20,
      halfPeriodSec: 8.4,
      delaySec: -4.6,
      direction: 'ccw',
    },
    rotation: {
      mode: 'rock',
      rockDeg: 4,
      periodSec: 8.4,
      delaySec: -4.6,
    },
    scrollFactorX: 0.02,
    scrollFactorY: -0.48,
    scrollRotateDeg: 0.04,
  },
  {
    id: 'p-yellow-squircle-inner-r',
    shape: 'squircle',
    tone: 'yellow',
    positionClass:
      'right-[25%] top-[236px] xl:right-[28%] min-[1400px]:right-[30%] 2xl:right-[32%]',
    visibilityClass: 'hidden lg:block',
    width: 32,
    height: 32,
    baseRotateDeg: 22,
    opacity: 0.86,
    motion: {
      kind: 'curve',
      driftX: 5,
      driftY: 9,
      periodXSec: 8.6,
      periodYSec: 7.4,
      delayXSec: -3.1,
      delayYSec: -1.4,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 4,
      periodSec: 7.4,
      delaySec: -1.4,
    },
    scrollFactorX: 0.015,
    scrollFactorY: -0.36,
    scrollRotateDeg: 0.04,
  },
  {
    id: 'p-purple-sparkle-top-r',
    shape: 'sparkle',
    tone: 'purple',
    positionClass:
      'right-[4%] top-[288px] sm:right-[8%] sm:top-[282px] xl:right-[10.5%] min-[1400px]:right-[12%] 2xl:right-[14%]',
    visibilityClass: 'block',
    width: 36,
    height: 36,
    baseRotateDeg: 10,
    opacity: 0.36,
    motion: {
      kind: 'curve',
      driftX: 5,
      driftY: 8,
      periodXSec: 9.8,
      periodYSec: 8.2,
      delayXSec: -4.6,
      delayYSec: -2.4,
    },
    rotation: {
      mode: 'spin',
      periodSec: 34,
      delaySec: -15,
      direction: 'reverse',
    },
    scrollFactorX: 0.02,
    scrollFactorY: -0.4,
    scrollRotateDeg: 0.05,
  },
  {
    id: 'p-neutral-pill-mid-r',
    shape: 'mini-pill',
    tone: 'neutral',
    positionClass: 'right-[3.2%] top-[56%] min-[1400px]:right-[5.8%] 2xl:right-[8.5%]',
    visibilityClass: 'hidden xl:block',
    width: 44,
    height: 19,
    baseRotateDeg: -32,
    opacity: 0.44,
    motion: {
      kind: 'curve',
      driftX: 5,
      driftY: 7,
      periodXSec: 10.0,
      periodYSec: 8.6,
      delayXSec: -5.4,
      delayYSec: -2.9,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 2.5,
      periodSec: 8.6,
      delaySec: -2.9,
    },
    scrollFactorX: 0.015,
    scrollFactorY: -0.26,
    scrollRotateDeg: -0.03,
  },
  {
    id: 'p-green-double-low-r',
    shape: 'double-pill',
    tone: 'green',
    positionClass: 'right-[2.6%] top-[80%] min-[1400px]:right-[5%] 2xl:right-[7.6%]',
    visibilityClass: 'hidden xl:block',
    width: 56,
    height: 27,
    baseRotateDeg: -24,
    opacity: 0.84,
    motion: {
      kind: 'curve',
      driftX: 6,
      driftY: 9,
      periodXSec: 9.6,
      periodYSec: 8.2,
      delayXSec: -3.3,
      delayYSec: -6.8,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 3.5,
      periodSec: 8.2,
      delaySec: -6.8,
    },
    scrollFactorX: 0.02,
    scrollFactorY: -0.42,
    scrollRotateDeg: -0.04,
  },
]

const LEADERBOARD_POSITION_OVERRIDES: Partial<Record<string, string>> = {
  'p-coral-tri-inner-l':
    'left-[4%] top-[292px] sm:left-[18%] sm:top-[306px] xl:left-[22%] min-[1400px]:left-[25%] 2xl:left-[28%]',
  'p-yellow-squircle-inner-r':
    'right-[21%] top-[244px] xl:right-[24%] min-[1400px]:right-[26.5%] 2xl:right-[29%]',
}

const LEADERBOARD_ACCENTS: readonly PublicHeroBackdropAccent[] = PROFILE_ACCENTS.map((item) => ({
  ...item,
  id: item.id.replace(/^p-/, 'l-'),
  positionClass: LEADERBOARD_POSITION_OVERRIDES[item.id] ?? item.positionClass,
}))

export function getPublicHeroBackdropAccents(
  variant: PublicHeroBackdropVariant
): readonly PublicHeroBackdropAccent[] {
  return variant === 'leaderboard' ? LEADERBOARD_ACCENTS : PROFILE_ACCENTS
}

export function buildBackdropScrollStyle(
  item: PublicHeroBackdropAccent
): Record<string, string | number> {
  return {
    opacity: item.opacity,
    '--ambient-scroll-x': `${item.scrollFactorX}px`,
    '--ambient-scroll-y': `${item.scrollFactorY}px`,
    '--ambient-scroll-rot': `${item.scrollRotateDeg}deg`,
  }
}

export function buildBackdropMotionStyles(item: PublicHeroBackdropAccent) {
  if (item.motion.kind === 'orbit') {
    const halfPeriod = item.motion.halfPeriodSec
    const phaseShift = item.motion.direction === 'cw' ? -1.5 * halfPeriod : -0.5 * halfPeriod
    return {
      axis: undefined,
      outer: {
        '--ambient-dx': `${item.motion.radiusX}px`,
        '--ambient-tx': `${halfPeriod}s`,
        '--ambient-delay-x': `${item.motion.delaySec}s`,
      },
      inner: {
        '--ambient-dy': `${item.motion.radiusY}px`,
        '--ambient-ty': `${halfPeriod}s`,
        '--ambient-delay-y': `${(item.motion.delaySec + phaseShift).toFixed(2)}s`,
      },
    }
  }
  if (item.motion.kind === 'arc') {
    return {
      axis: { '--ambient-arc-angle': `${item.motion.angleDeg}deg` },
      outer: {
        '--ambient-dx': `${item.motion.chordHalf}px`,
        '--ambient-tx': `${item.motion.periodSec}s`,
        '--ambient-delay-x': `${item.motion.delaySec}s`,
      },
      inner: {
        '--ambient-arc-angle': `${item.motion.angleDeg}deg`,
        '--ambient-arc-bow': `${item.motion.bowHalf}px`,
        '--ambient-ty': `${(item.motion.periodSec / 2).toFixed(2)}s`,
        '--ambient-delay-y': `${item.motion.delaySec}s`,
      },
    }
  }
  return {
    axis: undefined,
    outer: {
      '--ambient-dx': `${item.motion.driftX}px`,
      '--ambient-tx': `${item.motion.periodXSec}s`,
      '--ambient-delay-x': `${item.motion.delayXSec}s`,
    },
    inner: {
      '--ambient-dy': `${item.motion.driftY}px`,
      '--ambient-ty': `${item.motion.periodYSec}s`,
      '--ambient-delay-y': `${item.motion.delayYSec}s`,
    },
  }
}

export function buildBackdropRotationStyle(
  item: PublicHeroBackdropAccent
): Record<string, string> | undefined {
  if (item.rotation.mode === 'none') {
    return item.baseRotateDeg !== 0
      ? { transform: `rotate(${item.baseRotateDeg}deg)` }
      : undefined
  }
  if (item.rotation.mode === 'spin') {
    return {
      '--ambient-rot-base': `${item.baseRotateDeg}deg`,
      '--ambient-spin-t': `${item.rotation.periodSec}s`,
      '--ambient-rot-delay': `${item.rotation.delaySec}s`,
      '--ambient-spin-dir': item.rotation.direction,
    }
  }
  return {
    '--ambient-rot-base': `${item.baseRotateDeg}deg`,
    '--ambient-rot-a': `${item.baseRotateDeg - item.rotation.rockDeg}deg`,
    '--ambient-rot-b': `${item.baseRotateDeg + item.rotation.rockDeg}deg`,
    '--ambient-rock-t': `${item.rotation.periodSec}s`,
    '--ambient-rot-delay': `${item.rotation.delaySec}s`,
  }
}
