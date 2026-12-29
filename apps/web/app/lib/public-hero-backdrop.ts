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
    id: 'p-yellow-double',
    shape: 'double-pill',
    tone: 'yellow',
    positionClass:
      'left-[3.5%] top-[86px] sm:left-[4%] sm:top-[92px] min-[1400px]:left-[4.5%] 2xl:left-[5.5%]',
    visibilityClass: 'block',
    width: 60,
    height: 29,
    baseRotateDeg: -30,
    opacity: 0.9,
    motion: {
      kind: 'arc',
      angleDeg: -22,
      chordHalf: 16,
      bowHalf: 3.5,
      periodSec: 10.5,
      delaySec: -2.4,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 7,
      periodSec: 11.4,
      delaySec: -3.1,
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
      kind: 'orbit',
      radiusX: 11,
      radiusY: 11,
      halfPeriodSec: 9.5,
      delaySec: -2.6,
      direction: 'cw',
    },
    rotation: {
      mode: 'rock',
      rockDeg: 6,
      periodSec: 12.2,
      delaySec: -4.8,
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
      kind: 'arc',
      angleDeg: 28,
      chordHalf: 15,
      bowHalf: -3,
      periodSec: 11.8,
      delaySec: -5.4,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 7,
      periodSec: 12.8,
      delaySec: -6.2,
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
      driftX: 12,
      driftY: 10,
      periodXSec: 11.2,
      periodYSec: 14.4,
      delayXSec: -3.2,
      delayYSec: -7.1,
    },
    rotation: {
      mode: 'spin',
      periodSec: 44,
      delaySec: -11,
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
      kind: 'orbit',
      radiusX: 8,
      radiusY: 8,
      halfPeriodSec: 11.5,
      delaySec: -4.2,
      direction: 'ccw',
    },
    rotation: {
      mode: 'rock',
      rockDeg: 2.5,
      periodSec: 14,
      delaySec: -5,
    },
    scrollFactorX: -0.01,
    scrollFactorY: -0.22,
    scrollRotateDeg: 0.015,
  },
  {
    id: 'p-purple-sparkle-low-l',
    shape: 'sparkle',
    tone: 'purple',
    positionClass: 'left-[3.5%] top-[78%] min-[1400px]:left-[6.2%] 2xl:left-[8.8%]',
    visibilityClass: 'hidden xl:block',
    width: 38,
    height: 38,
    baseRotateDeg: -8,
    opacity: 0.82,
    motion: {
      kind: 'arc',
      angleDeg: -34,
      chordHalf: 14,
      bowHalf: 3,
      periodSec: 10.2,
      delaySec: -4.6,
    },
    rotation: {
      mode: 'spin',
      periodSec: 38,
      delaySec: -8.5,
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
      kind: 'arc',
      angleDeg: 18,
      chordHalf: 14,
      bowHalf: -3,
      periodSec: 11.4,
      delaySec: -3.6,
    },
    rotation: {
      mode: 'spin',
      periodSec: 48,
      delaySec: -16,
      direction: 'normal',
    },
    scrollFactorX: -0.015,
    scrollFactorY: -0.28,
    scrollRotateDeg: 0.045,
  },
  {
    id: 'p-blue-faceted-top-r',
    shape: 'faceted-pill',
    tone: 'blue',
    positionClass:
      'right-[3.5%] top-[102px] sm:right-[4%] sm:top-[128px] min-[1400px]:right-[4.5%] 2xl:right-[5.5%]',
    visibilityClass: 'block',
    width: 62,
    height: 30,
    baseRotateDeg: -12,
    opacity: 0.88,
    motion: {
      kind: 'orbit',
      radiusX: 12,
      radiusY: 10,
      halfPeriodSec: 10.5,
      delaySec: -5.8,
      direction: 'ccw',
    },
    rotation: {
      mode: 'rock',
      rockDeg: 6,
      periodSec: 12.6,
      delaySec: -3.2,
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
      kind: 'orbit',
      radiusX: 10,
      radiusY: 10,
      halfPeriodSec: 9.2,
      delaySec: -3.9,
      direction: 'cw',
    },
    rotation: {
      mode: 'rock',
      rockDeg: 8,
      periodSec: 11.2,
      delaySec: -5.5,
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
      driftX: 11,
      driftY: 12,
      periodXSec: 12.8,
      periodYSec: 10.4,
      delayXSec: -5.6,
      delayYSec: -3.2,
    },
    rotation: {
      mode: 'spin',
      periodSec: 42,
      delaySec: -19,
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
      kind: 'arc',
      angleDeg: -32,
      chordHalf: 17,
      bowHalf: 3.5,
      periodSec: 12.4,
      delaySec: -6.8,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 5,
      periodSec: 13.6,
      delaySec: -4.9,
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
      driftX: 11,
      driftY: 10,
      periodXSec: 13.2,
      periodYSec: 10.8,
      delayXSec: -4.1,
      delayYSec: -8.6,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 7,
      periodSec: 11.8,
      delaySec: -6.4,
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
): Record<string, string> {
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
