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
  /** Responsive positioning classes (Tailwind utility classes) */
  positionClass: string
  /** Whether to show on narrow mobile viewports (< 640px) */
  showOnMobile: boolean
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
}

const PROFILE_ACCENTS: readonly PublicHeroBackdropAccent[] = [
  {
    id: 'p-yellow-double',
    shape: 'double-pill',
    tone: 'yellow',
    positionClass: 'left-[5%] top-[10%] sm:left-[10%] sm:top-[13%]',
    showOnMobile: true,
    width: 26,
    height: 13,
    baseRotateDeg: -34,
    opacity: 0.92,
    driftX: 8,
    driftY: 7,
    rockDeg: 11,
    periodXSec: 11.4,
    periodYSec: 14.8,
    delayXSec: -1.8,
    delayYSec: -4.2,
  },
  {
    id: 'p-dot-grid',
    shape: 'dot-grid',
    tone: 'neutral',
    positionClass: 'left-[22%] top-[7%]',
    showOnMobile: false,
    width: 22,
    height: 22,
    baseRotateDeg: 0,
    opacity: 0.58,
    driftX: 6,
    driftY: 5,
    rockDeg: 5,
    periodXSec: 15.2,
    periodYSec: 12.1,
    delayXSec: -5.4,
    delayYSec: -2.1,
  },
  {
    id: 'p-neutral-circle',
    shape: 'circle',
    tone: 'neutral',
    positionClass: 'left-[4%] top-[48%]',
    showOnMobile: false,
    width: 11,
    height: 11,
    baseRotateDeg: 0,
    opacity: 0.55,
    driftX: 7,
    driftY: 8,
    rockDeg: 0,
    periodXSec: 13.6,
    periodYSec: 10.4,
    delayXSec: -3.2,
    delayYSec: -7.1,
  },
  {
    id: 'p-green-double',
    shape: 'double-pill',
    tone: 'green',
    positionClass: 'left-[15%] top-[69%]',
    showOnMobile: false,
    width: 24,
    height: 12,
    baseRotateDeg: 42,
    opacity: 0.88,
    driftX: 9,
    driftY: 6,
    rockDeg: 12,
    periodXSec: 12.8,
    periodYSec: 9.7,
    delayXSec: -6.5,
    delayYSec: -1.4,
  },
  {
    id: 'p-coral-tri',
    shape: 'triangle',
    tone: 'coral',
    positionClass: 'left-[6%] top-[80%] sm:left-[7%] sm:top-[82%]',
    showOnMobile: true,
    width: 14,
    height: 14,
    baseRotateDeg: -16,
    opacity: 0.85,
    driftX: 6,
    driftY: 7,
    rockDeg: 14,
    periodXSec: 10.8,
    periodYSec: 13.9,
    delayXSec: -2.6,
    delayYSec: -6.3,
  },
  {
    id: 'p-green-tri',
    shape: 'triangle',
    tone: 'green',
    positionClass: 'right-[21%] top-[8%]',
    showOnMobile: false,
    width: 13,
    height: 13,
    baseRotateDeg: 18,
    opacity: 0.86,
    driftX: 7,
    driftY: 6,
    rockDeg: 13,
    periodXSec: 11.9,
    periodYSec: 15.1,
    delayXSec: -4.8,
    delayYSec: -1.9,
  },
  {
    id: 'p-blue-faceted',
    shape: 'faceted-pill',
    tone: 'blue',
    positionClass: 'right-[5%] top-[16%] sm:right-[9%] sm:top-[23%]',
    showOnMobile: true,
    width: 26,
    height: 13,
    baseRotateDeg: -10,
    opacity: 0.9,
    driftX: 9,
    driftY: 7,
    rockDeg: 10,
    periodXSec: 13.4,
    periodYSec: 10.6,
    delayXSec: -3.7,
    delayYSec: -8.2,
  },
  {
    id: 'p-neutral-pill',
    shape: 'mini-pill',
    tone: 'neutral',
    positionClass: 'right-[14%] top-[51%]',
    showOnMobile: false,
    width: 19,
    height: 9,
    baseRotateDeg: -34,
    opacity: 0.56,
    driftX: 7,
    driftY: 6,
    rockDeg: 9,
    periodXSec: 14.5,
    periodYSec: 11.2,
    delayXSec: -7.2,
    delayYSec: -3.4,
  },
  {
    id: 'p-yellow-squircle',
    shape: 'squircle',
    tone: 'yellow',
    positionClass: 'right-[19%] top-[76%]',
    showOnMobile: false,
    width: 12,
    height: 12,
    baseRotateDeg: 16,
    opacity: 0.88,
    driftX: 6,
    driftY: 7,
    rockDeg: 14,
    periodXSec: 10.3,
    periodYSec: 13.5,
    delayXSec: -1.1,
    delayYSec: -5.6,
  },
  {
    id: 'p-purple-sparkle',
    shape: 'sparkle',
    tone: 'purple',
    positionClass: 'right-[6%] top-[76%] sm:right-[6%] sm:top-[73%]',
    showOnMobile: true,
    width: 15,
    height: 15,
    baseRotateDeg: 8,
    opacity: 0.84,
    driftX: 7,
    driftY: 8,
    rockDeg: 15,
    periodXSec: 12.2,
    periodYSec: 9.8,
    delayXSec: -5.1,
    delayYSec: -2.7,
  },
]

const LEADERBOARD_ACCENTS: readonly PublicHeroBackdropAccent[] = [
  {
    ...PROFILE_ACCENTS[0]!,
    id: 'l-yellow-double',
    positionClass: 'left-[5%] top-[10%] sm:left-[12%] sm:top-[14%]',
  },
  {
    ...PROFILE_ACCENTS[1]!,
    id: 'l-dot-grid',
    positionClass: 'left-[24%] top-[8%]',
  },
  {
    ...PROFILE_ACCENTS[2]!,
    id: 'l-neutral-circle',
    positionClass: 'left-[5%] top-[52%]',
  },
  {
    ...PROFILE_ACCENTS[3]!,
    id: 'l-green-double',
    positionClass: 'left-[14%] top-[72%]',
  },
  {
    ...PROFILE_ACCENTS[4]!,
    id: 'l-coral-tri',
    positionClass: 'left-[6%] top-[78%] sm:left-[7%] sm:top-[84%]',
  },
  {
    ...PROFILE_ACCENTS[5]!,
    id: 'l-green-tri',
    positionClass: 'right-[23%] top-[9%]',
  },
  {
    ...PROFILE_ACCENTS[6]!,
    id: 'l-blue-faceted',
    positionClass: 'right-[5%] top-[14%] sm:right-[10%] sm:top-[22%]',
  },
  {
    ...PROFILE_ACCENTS[7]!,
    id: 'l-neutral-pill',
    positionClass: 'right-[13%] top-[54%]',
  },
  {
    ...PROFILE_ACCENTS[8]!,
    id: 'l-yellow-squircle',
    positionClass: 'right-[17%] top-[78%]',
  },
  {
    ...PROFILE_ACCENTS[9]!,
    id: 'l-purple-sparkle',
    positionClass: 'right-[6%] top-[74%] sm:right-[7%] sm:top-[72%]',
  },
]

export function getPublicHeroBackdropAccents(
  variant: PublicHeroBackdropVariant
): readonly PublicHeroBackdropAccent[] {
  return variant === 'leaderboard' ? LEADERBOARD_ACCENTS : PROFILE_ACCENTS
}
