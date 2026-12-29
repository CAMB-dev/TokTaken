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
  /** Horizontal half-amplitude (px) for curved Lissajous drift */
  driftX: number
  /** Vertical half-amplitude (px) for curved Lissajous drift */
  driftY: number
  /** Gentle rocking rotation half-amplitude (deg) */
  rockDeg: number
  /** Independent X / Y oscillation periods (s) to trace smooth organic curves */
  periodXSec: number
  periodYSec: number
  delayXSec: number
  delayYSec: number
  /** Extra horizontal displacement (px) per 1px of window scrollY */
  scrollFactorX: number
  /** Extra vertical displacement (px) per 1px of window scrollY (negative = moves up faster) */
  scrollFactorY: number
  /** Extra rotation (deg) per 1px of window scrollY */
  scrollRotateDeg: number
}

const PROFILE_ACCENTS: readonly PublicHeroBackdropAccent[] = [
  /* ── Left Constellation: Wide Top Anchor + Inner Hero Accents + Centered Side Gutter ── */
  {
    id: 'p-yellow-double',
    shape: 'double-pill',
    tone: 'yellow',
    positionClass:
      'left-[4%] top-[86px] sm:left-[4.5%] sm:top-[96px] min-[1400px]:left-[5%] 2xl:left-[6%]',
    visibilityClass: 'block',
    width: 46,
    height: 22,
    baseRotateDeg: -32,
    opacity: 0.9,
    driftX: 20,
    driftY: 18,
    rockDeg: 18,
    periodXSec: 7.4,
    periodYSec: 9.2,
    delayXSec: -1.4,
    delayYSec: -3.2,
    scrollFactorX: -0.11,
    scrollFactorY: -0.78,
    scrollRotateDeg: -0.14,
  },
  {
    id: 'p-dot-grid-top',
    shape: 'dot-grid',
    tone: 'neutral',
    positionClass: 'left-[20%] top-[128px] min-[1400px]:left-[23%] 2xl:left-[25%]',
    visibilityClass: 'hidden md:block',
    width: 38,
    height: 38,
    baseRotateDeg: 0,
    opacity: 0.52,
    driftX: 14,
    driftY: 13,
    rockDeg: 8,
    periodXSec: 9.6,
    periodYSec: 7.8,
    delayXSec: -4.1,
    delayYSec: -1.6,
    scrollFactorX: 0.06,
    scrollFactorY: -0.36,
    scrollRotateDeg: 0.06,
  },
  {
    id: 'p-green-double',
    shape: 'double-pill',
    tone: 'green',
    positionClass:
      'left-[8%] top-[226px] xl:left-[11%] min-[1400px]:left-[12.5%] 2xl:left-[14.5%]',
    visibilityClass: 'hidden sm:block',
    width: 42,
    height: 20,
    baseRotateDeg: 36,
    opacity: 0.86,
    driftX: 22,
    driftY: 17,
    rockDeg: 19,
    periodXSec: 8.1,
    periodYSec: 6.4,
    delayXSec: -4.8,
    delayYSec: -1.1,
    scrollFactorX: -0.09,
    scrollFactorY: -0.62,
    scrollRotateDeg: 0.13,
  },
  {
    id: 'p-coral-tri-top',
    shape: 'triangle',
    tone: 'coral',
    positionClass:
      'left-[4.5%] top-[292px] sm:left-[18%] sm:top-[296px] xl:left-[21%] min-[1400px]:left-[23.5%] 2xl:left-[25.5%]',
    visibilityClass: 'block',
    width: 24,
    height: 24,
    baseRotateDeg: -18,
    opacity: 0.84,
    driftX: 17,
    driftY: 19,
    rockDeg: 22,
    periodXSec: 6.8,
    periodYSec: 8.7,
    delayXSec: -2.0,
    delayYSec: -4.9,
    scrollFactorX: 0.08,
    scrollFactorY: -0.52,
    scrollRotateDeg: -0.17,
  },
  {
    id: 'p-neutral-circle-mid',
    shape: 'circle',
    tone: 'neutral',
    positionClass: 'left-[3.8%] top-[47%] min-[1400px]:left-[6.2%] 2xl:left-[8.5%]',
    visibilityClass: 'hidden xl:block',
    width: 19,
    height: 19,
    baseRotateDeg: 0,
    opacity: 0.5,
    driftX: 15,
    driftY: 17,
    rockDeg: 0,
    periodXSec: 8.8,
    periodYSec: 6.9,
    delayXSec: -2.4,
    delayYSec: -5.3,
    scrollFactorX: -0.07,
    scrollFactorY: -0.38,
    scrollRotateDeg: 0,
  },
  {
    id: 'p-yellow-squircle-mid',
    shape: 'squircle',
    tone: 'yellow',
    positionClass: 'left-[5.5%] top-[63%] min-[1400px]:left-[8.5%] 2xl:left-[11.5%]',
    visibilityClass: 'hidden xl:block',
    width: 24,
    height: 24,
    baseRotateDeg: 16,
    opacity: 0.84,
    driftX: 18,
    driftY: 16,
    rockDeg: 21,
    periodXSec: 7.1,
    periodYSec: 8.9,
    delayXSec: -1.3,
    delayYSec: -4.4,
    scrollFactorX: -0.1,
    scrollFactorY: -0.64,
    scrollRotateDeg: 0.15,
  },
  {
    id: 'p-purple-sparkle-low',
    shape: 'sparkle',
    tone: 'purple',
    positionClass: 'left-[3.8%] top-[81%] min-[1400px]:left-[6%] 2xl:left-[8.5%]',
    visibilityClass: 'hidden xl:block',
    width: 28,
    height: 28,
    baseRotateDeg: -8,
    opacity: 0.82,
    driftX: 19,
    driftY: 19,
    rockDeg: 24,
    periodXSec: 7.5,
    periodYSec: 9.1,
    delayXSec: -4.6,
    delayYSec: -1.9,
    scrollFactorX: -0.12,
    scrollFactorY: -0.82,
    scrollRotateDeg: -0.18,
  },

  /* ── Right Constellation: Asymmetric Staggered Rhythm Matching Outer Alignment ── */
  {
    id: 'p-green-tri-top',
    shape: 'triangle',
    tone: 'green',
    positionClass: 'right-[20%] top-[98px] min-[1400px]:right-[23.5%] 2xl:right-[25.5%]',
    visibilityClass: 'hidden md:block',
    width: 22,
    height: 22,
    baseRotateDeg: 20,
    opacity: 0.84,
    driftX: 17,
    driftY: 15,
    rockDeg: 20,
    periodXSec: 7.6,
    periodYSec: 9.5,
    delayXSec: -3.5,
    delayYSec: -1.4,
    scrollFactorX: -0.07,
    scrollFactorY: -0.48,
    scrollRotateDeg: 0.14,
  },
  {
    id: 'p-blue-faceted-top',
    shape: 'faceted-pill',
    tone: 'blue',
    positionClass:
      'right-[4%] top-[104px] sm:right-[4.5%] sm:top-[132px] min-[1400px]:right-[5%] 2xl:right-[6%]',
    visibilityClass: 'block',
    width: 48,
    height: 23,
    baseRotateDeg: -14,
    opacity: 0.88,
    driftX: 22,
    driftY: 18,
    rockDeg: 16,
    periodXSec: 8.5,
    periodYSec: 6.7,
    delayXSec: -2.8,
    delayYSec: -6.1,
    scrollFactorX: 0.12,
    scrollFactorY: -0.84,
    scrollRotateDeg: 0.12,
  },
  {
    id: 'p-neutral-pill-top',
    shape: 'mini-pill',
    tone: 'neutral',
    positionClass:
      'right-[14%] top-[212px] xl:right-[17%] min-[1400px]:right-[19%] 2xl:right-[21.5%]',
    visibilityClass: 'hidden sm:block',
    width: 32,
    height: 14,
    baseRotateDeg: -32,
    opacity: 0.52,
    driftX: 16,
    driftY: 15,
    rockDeg: 14,
    periodXSec: 9.2,
    periodYSec: 7.2,
    delayXSec: -5.4,
    delayYSec: -2.6,
    scrollFactorX: 0.07,
    scrollFactorY: -0.42,
    scrollRotateDeg: -0.1,
  },
  {
    id: 'p-purple-sparkle-top',
    shape: 'sparkle',
    tone: 'purple',
    positionClass:
      'right-[4.5%] top-[288px] sm:right-[6%] sm:top-[284px] min-[1400px]:right-[8%] 2xl:right-[10.5%]',
    visibilityClass: 'block',
    width: 26,
    height: 26,
    baseRotateDeg: 10,
    opacity: 0.84,
    driftX: 18,
    driftY: 20,
    rockDeg: 23,
    periodXSec: 7.9,
    periodYSec: 6.3,
    delayXSec: -3.8,
    delayYSec: -2.1,
    scrollFactorX: 0.1,
    scrollFactorY: -0.7,
    scrollRotateDeg: 0.17,
  },
  {
    id: 'p-dot-grid-mid',
    shape: 'dot-grid',
    tone: 'neutral',
    positionClass: 'right-[3.8%] top-[52%] min-[1400px]:right-[6.5%] 2xl:right-[9%]',
    visibilityClass: 'hidden xl:block',
    width: 34,
    height: 34,
    baseRotateDeg: 0,
    opacity: 0.48,
    driftX: 14,
    driftY: 13,
    rockDeg: 7,
    periodXSec: 9.4,
    periodYSec: 7.7,
    delayXSec: -3.1,
    delayYSec: -5.2,
    scrollFactorX: 0.06,
    scrollFactorY: -0.34,
    scrollRotateDeg: -0.06,
  },
  {
    id: 'p-green-double-mid',
    shape: 'double-pill',
    tone: 'green',
    positionClass: 'right-[4.5%] top-[69%] min-[1400px]:right-[7.5%] 2xl:right-[10.5%]',
    visibilityClass: 'hidden xl:block',
    width: 40,
    height: 19,
    baseRotateDeg: -26,
    opacity: 0.82,
    driftX: 20,
    driftY: 17,
    rockDeg: 18,
    periodXSec: 8.0,
    periodYSec: 6.6,
    delayXSec: -2.2,
    delayYSec: -5.9,
    scrollFactorX: 0.11,
    scrollFactorY: -0.74,
    scrollRotateDeg: -0.14,
  },
  {
    id: 'p-coral-tri-low',
    shape: 'triangle',
    tone: 'coral',
    positionClass: 'right-[4%] top-[85%] min-[1400px]:right-[6%] 2xl:right-[8.5%]',
    visibilityClass: 'hidden xl:block',
    width: 24,
    height: 24,
    baseRotateDeg: 22,
    opacity: 0.82,
    driftX: 17,
    driftY: 17,
    rockDeg: 22,
    periodXSec: 6.7,
    periodYSec: 8.5,
    delayXSec: -3.6,
    delayYSec: -1.3,
    scrollFactorX: 0.1,
    scrollFactorY: -0.68,
    scrollRotateDeg: 0.16,
  },
]

const LEADERBOARD_ACCENTS: readonly PublicHeroBackdropAccent[] = PROFILE_ACCENTS.map((item) => ({
  ...item,
  id: item.id.replace(/^p-/, 'l-'),
}))

export function getPublicHeroBackdropAccents(
  variant: PublicHeroBackdropVariant
): readonly PublicHeroBackdropAccent[] {
  return variant === 'leaderboard' ? LEADERBOARD_ACCENTS : PROFILE_ACCENTS
}
