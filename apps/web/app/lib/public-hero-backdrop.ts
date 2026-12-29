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
  /** Responsive visibility class (mobile keeps only the 4 upper Hero corner accents) */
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
  /* ── Zone 1: Upper Hero Band (top 9% – 36%) ── */
  {
    id: 'p-yellow-double',
    shape: 'double-pill',
    tone: 'yellow',
    positionClass: 'left-[3%] top-[9%] sm:left-[7%] sm:top-[10%] xl:left-[12%]',
    visibilityClass: 'block',
    width: 46,
    height: 22,
    baseRotateDeg: -34,
    opacity: 0.9,
    driftX: 10,
    driftY: 9,
    rockDeg: 10,
    periodXSec: 11.4,
    periodYSec: 14.8,
    delayXSec: -1.8,
    delayYSec: -4.2,
    scrollFactorX: -0.04,
    scrollFactorY: -0.44,
    scrollRotateDeg: -0.05,
  },
  {
    id: 'p-dot-grid-top',
    shape: 'dot-grid',
    tone: 'neutral',
    positionClass: 'left-[18%] top-[8%] xl:left-[23%]',
    visibilityClass: 'hidden sm:block',
    width: 38,
    height: 38,
    baseRotateDeg: 0,
    opacity: 0.52,
    driftX: 7,
    driftY: 6,
    rockDeg: 4,
    periodXSec: 15.2,
    periodYSec: 12.1,
    delayXSec: -5.4,
    delayYSec: -2.1,
    scrollFactorX: 0.02,
    scrollFactorY: -0.18,
    scrollRotateDeg: 0.02,
  },
  {
    id: 'p-green-double',
    shape: 'double-pill',
    tone: 'green',
    positionClass: 'left-[9%] top-[27%] xl:left-[15%]',
    visibilityClass: 'hidden md:block',
    width: 42,
    height: 20,
    baseRotateDeg: 42,
    opacity: 0.86,
    driftX: 11,
    driftY: 8,
    rockDeg: 11,
    periodXSec: 12.8,
    periodYSec: 9.7,
    delayXSec: -6.5,
    delayYSec: -1.4,
    scrollFactorX: -0.03,
    scrollFactorY: -0.34,
    scrollRotateDeg: 0.05,
  },
  {
    id: 'p-coral-tri-top',
    shape: 'triangle',
    tone: 'coral',
    positionClass: 'left-[4%] top-[34%] sm:left-[4%] sm:top-[35%] xl:left-[7%]',
    visibilityClass: 'block',
    width: 24,
    height: 24,
    baseRotateDeg: -16,
    opacity: 0.84,
    driftX: 8,
    driftY: 9,
    rockDeg: 13,
    periodXSec: 10.8,
    periodYSec: 13.9,
    delayXSec: -2.6,
    delayYSec: -6.3,
    scrollFactorX: 0.03,
    scrollFactorY: -0.28,
    scrollRotateDeg: -0.06,
  },
  {
    id: 'p-green-tri-top',
    shape: 'triangle',
    tone: 'green',
    positionClass: 'right-[19%] top-[9%] xl:right-[23%]',
    visibilityClass: 'hidden sm:block',
    width: 22,
    height: 22,
    baseRotateDeg: 18,
    opacity: 0.84,
    driftX: 8,
    driftY: 7,
    rockDeg: 12,
    periodXSec: 11.9,
    periodYSec: 15.1,
    delayXSec: -4.8,
    delayYSec: -1.9,
    scrollFactorX: -0.02,
    scrollFactorY: -0.24,
    scrollRotateDeg: 0.05,
  },
  {
    id: 'p-blue-faceted-top',
    shape: 'faceted-pill',
    tone: 'blue',
    positionClass: 'right-[3%] top-[11%] sm:right-[7%] sm:top-[13%] xl:right-[11%]',
    visibilityClass: 'block',
    width: 48,
    height: 23,
    baseRotateDeg: -12,
    opacity: 0.88,
    driftX: 11,
    driftY: 9,
    rockDeg: 9,
    periodXSec: 13.4,
    periodYSec: 10.6,
    delayXSec: -3.7,
    delayYSec: -8.2,
    scrollFactorX: 0.04,
    scrollFactorY: -0.46,
    scrollRotateDeg: 0.04,
  },
  {
    id: 'p-neutral-pill-top',
    shape: 'mini-pill',
    tone: 'neutral',
    positionClass: 'right-[13%] top-[26%] xl:right-[17%]',
    visibilityClass: 'hidden md:block',
    width: 32,
    height: 14,
    baseRotateDeg: -34,
    opacity: 0.52,
    driftX: 8,
    driftY: 7,
    rockDeg: 8,
    periodXSec: 14.5,
    periodYSec: 11.2,
    delayXSec: -7.2,
    delayYSec: -3.4,
    scrollFactorX: 0.02,
    scrollFactorY: -0.2,
    scrollRotateDeg: -0.04,
  },
  {
    id: 'p-purple-sparkle-top',
    shape: 'sparkle',
    tone: 'purple',
    positionClass: 'right-[4%] top-[33%] sm:right-[5%] sm:top-[34%] xl:right-[8%]',
    visibilityClass: 'block',
    width: 28,
    height: 28,
    baseRotateDeg: 8,
    opacity: 0.84,
    driftX: 9,
    driftY: 10,
    rockDeg: 14,
    periodXSec: 12.2,
    periodYSec: 9.8,
    delayXSec: -5.1,
    delayYSec: -2.7,
    scrollFactorX: 0.03,
    scrollFactorY: -0.38,
    scrollRotateDeg: 0.06,
  },

  /* ── Zone 2: Mid 100svh Flanks (top 47% – 66%, framing KPI / toolbar) ── */
  {
    id: 'p-neutral-circle-mid',
    shape: 'circle',
    tone: 'neutral',
    positionClass: 'left-[2.5%] top-[49%] xl:left-[5.5%]',
    visibilityClass: 'hidden lg:block',
    width: 19,
    height: 19,
    baseRotateDeg: 0,
    opacity: 0.5,
    driftX: 8,
    driftY: 9,
    rockDeg: 0,
    periodXSec: 13.6,
    periodYSec: 10.4,
    delayXSec: -3.2,
    delayYSec: -7.1,
    scrollFactorX: -0.02,
    scrollFactorY: -0.18,
    scrollRotateDeg: 0,
  },
  {
    id: 'p-yellow-squircle-mid',
    shape: 'squircle',
    tone: 'yellow',
    positionClass: 'left-[4.5%] top-[62%] xl:left-[8%]',
    visibilityClass: 'hidden lg:block',
    width: 24,
    height: 24,
    baseRotateDeg: 18,
    opacity: 0.84,
    driftX: 9,
    driftY: 8,
    rockDeg: 13,
    periodXSec: 10.9,
    periodYSec: 13.7,
    delayXSec: -1.6,
    delayYSec: -5.8,
    scrollFactorX: -0.03,
    scrollFactorY: -0.34,
    scrollRotateDeg: 0.05,
  },
  {
    id: 'p-dot-grid-mid',
    shape: 'dot-grid',
    tone: 'neutral',
    positionClass: 'right-[2.5%] top-[48%] xl:right-[6%]',
    visibilityClass: 'hidden lg:block',
    width: 34,
    height: 34,
    baseRotateDeg: 0,
    opacity: 0.48,
    driftX: 7,
    driftY: 6,
    rockDeg: 4,
    periodXSec: 14.8,
    periodYSec: 11.9,
    delayXSec: -4.1,
    delayYSec: -6.9,
    scrollFactorX: 0.02,
    scrollFactorY: -0.16,
    scrollRotateDeg: -0.02,
  },
  {
    id: 'p-green-double-mid',
    shape: 'double-pill',
    tone: 'green',
    positionClass: 'right-[2%] top-[63%] xl:right-[5.5%]',
    visibilityClass: 'hidden lg:block',
    width: 40,
    height: 19,
    baseRotateDeg: -28,
    opacity: 0.82,
    driftX: 10,
    driftY: 8,
    rockDeg: 10,
    periodXSec: 12.4,
    periodYSec: 10.2,
    delayXSec: -2.9,
    delayYSec: -8.1,
    scrollFactorX: 0.04,
    scrollFactorY: -0.4,
    scrollRotateDeg: -0.05,
  },

  /* ── Zone 3: Lower 100svh Flanks (top 75% – 90%, framing heatmap / table) ── */
  {
    id: 'p-purple-sparkle-low',
    shape: 'sparkle',
    tone: 'purple',
    positionClass: 'left-[2%] top-[77%] xl:left-[5%]',
    visibilityClass: 'hidden lg:block',
    width: 26,
    height: 26,
    baseRotateDeg: -10,
    opacity: 0.8,
    driftX: 9,
    driftY: 9,
    rockDeg: 14,
    periodXSec: 11.7,
    periodYSec: 14.3,
    delayXSec: -6.2,
    delayYSec: -2.4,
    scrollFactorX: -0.04,
    scrollFactorY: -0.42,
    scrollRotateDeg: -0.06,
  },
  {
    id: 'p-blue-faceted-low',
    shape: 'faceted-pill',
    tone: 'blue',
    positionClass: 'left-[5%] top-[89%] xl:left-[8.5%]',
    visibilityClass: 'hidden xl:block',
    width: 42,
    height: 20,
    baseRotateDeg: 22,
    opacity: 0.82,
    driftX: 10,
    driftY: 8,
    rockDeg: 9,
    periodXSec: 13.8,
    periodYSec: 10.9,
    delayXSec: -3.5,
    delayYSec: -7.4,
    scrollFactorX: -0.03,
    scrollFactorY: -0.48,
    scrollRotateDeg: 0.04,
  },
  {
    id: 'p-coral-tri-low',
    shape: 'triangle',
    tone: 'coral',
    positionClass: 'right-[3%] top-[78%] xl:right-[7%]',
    visibilityClass: 'hidden lg:block',
    width: 24,
    height: 24,
    baseRotateDeg: 24,
    opacity: 0.82,
    driftX: 8,
    driftY: 8,
    rockDeg: 13,
    periodXSec: 10.5,
    periodYSec: 13.2,
    delayXSec: -4.9,
    delayYSec: -1.8,
    scrollFactorX: 0.03,
    scrollFactorY: -0.36,
    scrollRotateDeg: 0.05,
  },
  {
    id: 'p-neutral-pill-low',
    shape: 'mini-pill',
    tone: 'neutral',
    positionClass: 'right-[2.5%] top-[90%] xl:right-[5%]',
    visibilityClass: 'hidden xl:block',
    width: 30,
    height: 13,
    baseRotateDeg: 32,
    opacity: 0.48,
    driftX: 7,
    driftY: 7,
    rockDeg: 8,
    periodXSec: 14.1,
    periodYSec: 11.4,
    delayXSec: -8.3,
    delayYSec: -3.1,
    scrollFactorX: 0.02,
    scrollFactorY: -0.24,
    scrollRotateDeg: -0.04,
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
