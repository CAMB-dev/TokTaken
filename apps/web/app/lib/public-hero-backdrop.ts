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
      kind: 'orbit'
      /** Circular ring radius (px) */
      radius: number
      /** Full circular revolution period (s) */
      periodSec: number
      delaySec: number
      direction: 'normal' | 'reverse'
    }
  | {
      kind: 'arc'
      /** Heading angle of the shallow arc axis (deg) */
      angleDeg: number
      /** Half-length of chord travel along axis (px) */
      chordHalf: number
      /** Shallow bow sagitta perpendicular to chord (px, positive or negative) */
      bow: number
      /** One-way glide duration (s) */
      periodSec: number
      delaySec: number
    }
  | {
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
      /** Gentle rocking half-amplitude (deg) around baseRotateDeg */
      rockDeg: number
      periodSec: number
      delaySec: number
    }
  | {
      mode: 'spin'
      /** Continuous 360° full-revolution period (s), never reverses */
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
  /** Extra horizontal displacement (px) per 1px of window scrollY */
  scrollFactorX: number
  /** Extra vertical displacement (px) per 1px of window scrollY (negative = moves up faster) */
  scrollFactorY: number
  /** Extra rotation (deg) per 1px of window scrollY */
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
      chordHalf: 36,
      bow: 8,
      periodSec: 14.5,
      delaySec: -3.2,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 14,
      periodSec: 11.8,
      delaySec: -2.4,
    },
    scrollFactorX: -0.11,
    scrollFactorY: -0.82,
    scrollRotateDeg: -0.14,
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
    opacity: 0.86,
    motion: {
      kind: 'orbit',
      radius: 22,
      periodSec: 21,
      delaySec: -5.4,
      direction: 'normal',
    },
    rotation: {
      mode: 'rock',
      rockDeg: 12,
      periodSec: 12.6,
      delaySec: -4.1,
    },
    scrollFactorX: -0.08,
    scrollFactorY: -0.68,
    scrollRotateDeg: -0.12,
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
    opacity: 0.86,
    motion: {
      kind: 'arc',
      angleDeg: 28,
      chordHalf: 34,
      bow: -7,
      periodSec: 16.2,
      delaySec: -7.8,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 15,
      periodSec: 13.4,
      delaySec: -5.2,
    },
    scrollFactorX: -0.09,
    scrollFactorY: -0.6,
    scrollRotateDeg: 0.13,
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
      driftX: 22,
      driftY: 20,
      periodXSec: 13.4,
      periodYSec: 16.8,
      delayXSec: -4.1,
      delayYSec: -8.9,
    },
    rotation: {
      mode: 'spin',
      periodSec: 28,
      delaySec: -7.5,
      direction: 'reverse',
    },
    scrollFactorX: 0.08,
    scrollFactorY: -0.54,
    scrollRotateDeg: -0.17,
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
    opacity: 0.48,
    motion: {
      kind: 'orbit',
      radius: 18,
      periodSec: 25.5,
      delaySec: -10.2,
      direction: 'reverse',
    },
    rotation: {
      mode: 'spin',
      periodSec: 38,
      delaySec: -12,
      direction: 'normal',
    },
    scrollFactorX: -0.06,
    scrollFactorY: -0.36,
    scrollRotateDeg: 0.05,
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
      angleDeg: -36,
      chordHalf: 32,
      bow: 7,
      periodSec: 13.8,
      delaySec: -6.4,
    },
    rotation: {
      mode: 'spin',
      periodSec: 24,
      delaySec: -5.5,
      direction: 'normal',
    },
    scrollFactorX: -0.12,
    scrollFactorY: -0.84,
    scrollRotateDeg: -0.18,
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
    opacity: 0.85,
    motion: {
      kind: 'arc',
      angleDeg: 16,
      chordHalf: 30,
      bow: -6,
      periodSec: 15.4,
      delaySec: -4.8,
    },
    rotation: {
      mode: 'spin',
      periodSec: 34,
      delaySec: -11,
      direction: 'normal',
    },
    scrollFactorX: -0.07,
    scrollFactorY: -0.5,
    scrollRotateDeg: 0.15,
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
      radius: 24,
      periodSec: 22.5,
      delaySec: -11.4,
      direction: 'reverse',
    },
    rotation: {
      mode: 'rock',
      rockDeg: 11,
      periodSec: 13.2,
      delaySec: -3.6,
    },
    scrollFactorX: 0.12,
    scrollFactorY: -0.86,
    scrollRotateDeg: 0.13,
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
      radius: 20,
      periodSec: 19.2,
      delaySec: -7.1,
      direction: 'normal',
    },
    rotation: {
      mode: 'spin',
      periodSec: 32,
      delaySec: -9.2,
      direction: 'normal',
    },
    scrollFactorX: 0.09,
    scrollFactorY: -0.66,
    scrollRotateDeg: 0.16,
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
    opacity: 0.84,
    motion: {
      kind: 'curve',
      driftX: 21,
      driftY: 22,
      periodXSec: 14.8,
      periodYSec: 12.2,
      delayXSec: -6.8,
      delayYSec: -3.9,
    },
    rotation: {
      mode: 'spin',
      periodSec: 30,
      delaySec: -14,
      direction: 'reverse',
    },
    scrollFactorX: 0.1,
    scrollFactorY: -0.72,
    scrollRotateDeg: 0.17,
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
    opacity: 0.5,
    motion: {
      kind: 'arc',
      angleDeg: -32,
      chordHalf: 36,
      bow: 8,
      periodSec: 16.6,
      delaySec: -9.4,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 10,
      periodSec: 14.5,
      delaySec: -6.1,
    },
    scrollFactorX: 0.08,
    scrollFactorY: -0.44,
    scrollRotateDeg: -0.1,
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
      driftX: 20,
      driftY: 18,
      periodXSec: 15.6,
      periodYSec: 12.8,
      delayXSec: -4.4,
      delayYSec: -10.8,
    },
    rotation: {
      mode: 'rock',
      rockDeg: 16,
      periodSec: 12.4,
      delaySec: -7.2,
    },
    scrollFactorX: 0.11,
    scrollFactorY: -0.78,
    scrollRotateDeg: -0.15,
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

export function buildBackdropScrollStyle(item: PublicHeroBackdropAccent): Record<string, string | number> {
  return {
    opacity: item.opacity,
    '--ambient-scroll-x': `${item.scrollFactorX}px`,
    '--ambient-scroll-y': `${item.scrollFactorY}px`,
    '--ambient-scroll-rot': `${item.scrollRotateDeg}deg`,
  }
}

export function buildBackdropMotionStyles(item: PublicHeroBackdropAccent) {
  if (item.motion.kind === 'orbit') {
    const shared = {
      '--ambient-t': `${item.motion.periodSec}s`,
      '--ambient-delay': `${item.motion.delaySec}s`,
      '--ambient-dir': item.motion.direction,
    }
    return {
      outer: shared,
      inner: { ...shared, '--ambient-r': `${item.motion.radius}px` },
      axis: undefined,
    }
  }
  if (item.motion.kind === 'arc') {
    return {
      axis: { '--ambient-arc-angle': `${item.motion.angleDeg}deg` },
      outer: {
        '--ambient-arc-len': `${item.motion.chordHalf}px`,
        '--ambient-t': `${item.motion.periodSec}s`,
        '--ambient-delay': `${item.motion.delaySec}s`,
      },
      inner: {
        '--ambient-arc-angle': `${item.motion.angleDeg}deg`,
        '--ambient-arc-bow': `${item.motion.bow}px`,
        '--ambient-t': `${item.motion.periodSec}s`,
        '--ambient-delay': `${item.motion.delaySec}s`,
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

export function buildBackdropRotationStyle(item: PublicHeroBackdropAccent): Record<string, string> {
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
