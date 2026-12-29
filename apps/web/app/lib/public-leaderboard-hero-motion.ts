import type { HeroMotifMotionState } from './public-profile-hero-motion'
import {
  clamp01,
  easeInBack,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  lerp,
} from './public-profile-hero-motion'

export type LeaderboardHeroMotionMode = 'intro' | 'replay'

export interface LeaderboardHeroMotionFrame {
  trophyScallop: number
  trophyAngleDeg: number
  trophyBadgeScale: number
  trophyIconScale: number
  trophyIconRotateDeg: number
  motifs: [HeroMotifMotionState, HeroMotifMotionState]
  done: boolean
}

export const LEADERBOARD_HERO_INTRO_MS = 1950
export const LEADERBOARD_HERO_RETRACT_MS = 380
export const LEADERBOARD_HERO_PAUSE_MS = 140
export const LEADERBOARD_HERO_REPLAY_OFFSET_MS =
  LEADERBOARD_HERO_RETRACT_MS + LEADERBOARD_HERO_PAUSE_MS
export const LEADERBOARD_HERO_REPLAY_TOTAL_MS =
  LEADERBOARD_HERO_REPLAY_OFFSET_MS + LEADERBOARD_HERO_INTRO_MS

const FAN_START_MS = 100
const FAN_DURATION_MS = 660
const MORPH_STARTS_MS: readonly [number, number] = [960, 1110]
const MORPH_DURATIONS_MS: readonly [number, number] = [480, 500]

function windowProgress(elapsedMs: number, startMs: number, durationMs: number): number {
  if (durationMs <= 0) return elapsedMs >= startMs ? 1 : 0
  return clamp01((elapsedMs - startMs) / durationMs)
}

function createSettledMotif(index: 0 | 1): HeroMotifMotionState {
  return {
    spread: 1,
    scale: 1,
    opacity: 1,
    morph: 1,
    blobAngleDeg: index === 0 ? 8 : -12,
    iconReveal: 1,
    colorShift: 1,
    floatY: 0,
  }
}

export function createSettledLeaderboardHeroFrame(): LeaderboardHeroMotionFrame {
  return {
    trophyScallop: 1,
    trophyAngleDeg: 0,
    trophyBadgeScale: 1,
    trophyIconScale: 1,
    trophyIconRotateDeg: 0,
    motifs: [createSettledMotif(0), createSettledMotif(1)],
    done: true,
  }
}

function evaluateIntroFrame(elapsedMs: number): LeaderboardHeroMotionFrame {
  if (elapsedMs >= LEADERBOARD_HERO_INTRO_MS) {
    return createSettledLeaderboardHeroFrame()
  }

  const badgeInT = windowProgress(elapsedMs, 0, 320)
  const trophyBadgeScale = lerp(0.88, 1, easeOutCubic(badgeInT))

  const bloomT = windowProgress(elapsedMs, 260, 760)
  const trophyScallop = bloomT <= 0 ? 0 : Math.max(0, easeOutBack(bloomT, 0.55))

  const spinT = windowProgress(elapsedMs, 240, 1380)
  const trophyAngleDeg = lerp(-34, 0, easeOutCubic(spinT))

  // Subtle celebratory bounce & damped tilt on the trophy icon as the scallop blooms
  const iconPopT = windowProgress(elapsedMs, 240, 560)
  const trophyIconScale = iconPopT <= 0 ? 0.82 : lerp(0.82, 1, easeOutBack(iconPopT, 1.45))
  const wobbleT = windowProgress(elapsedMs, 280, 760)
  const trophyIconRotateDeg =
    wobbleT > 0 && wobbleT < 1
      ? Math.sin(wobbleT * Math.PI * 2.5) * (1 - wobbleT) * (1 - wobbleT) * -10
      : 0

  const motifs = ([0, 1] as const).map((index): HeroMotifMotionState => {
    const fanT = windowProgress(elapsedMs, FAN_START_MS, FAN_DURATION_MS)
    const spread = fanT <= 0 ? 0 : easeOutBack(fanT, 1.35)
    const fanScale = fanT <= 0 ? 0.24 : lerp(0.24, 1, easeOutBack(fanT, 1.38))

    const morphStart = MORPH_STARTS_MS[index]
    const morphDur = MORPH_DURATIONS_MS[index]
    const morphT = windowProgress(elapsedMs, morphStart, morphDur)
    const morph = easeInOutCubic(morphT)

    const morphPulse =
      morphT > 0 && morphT < 1
        ? 1 - 0.055 * Math.sin(Math.PI * morphT) + 0.05 * Math.sin(Math.PI * Math.max(0, (morphT - 0.48) / 0.52))
        : 1

    const spinEnd = morphStart + morphDur * 0.72
    const spinPhase = easeOutCubic(windowProgress(elapsedMs, FAN_START_MS, spinEnd - FAN_START_MS))
    const blobAngleDeg = index === 0 ? lerp(-58, 8, spinPhase) : lerp(56, -12, spinPhase)

    const iconInT = windowProgress(elapsedMs, morphStart + morphDur * 0.34, 340)
    const iconReveal = iconInT <= 0 ? 0 : easeOutBack(iconInT, 1.6)

    const colorT = windowProgress(elapsedMs, morphStart + morphDur * 0.14, morphDur * 0.72)
    const colorShift = easeInOutCubic(colorT)

    return {
      spread,
      scale: fanScale * morphPulse,
      opacity: clamp01((spread - 0.08) / 0.14),
      morph,
      blobAngleDeg,
      iconReveal,
      colorShift,
      floatY: 0,
    }
  }) as LeaderboardHeroMotionFrame['motifs']

  return {
    trophyScallop,
    trophyAngleDeg,
    trophyBadgeScale,
    trophyIconScale,
    trophyIconRotateDeg,
    motifs,
    done: false,
  }
}

export function computeLeaderboardHeroFrame(
  elapsedMs: number,
  mode: LeaderboardHeroMotionMode
): LeaderboardHeroMotionFrame {
  if (mode === 'intro') {
    return evaluateIntroFrame(elapsedMs)
  }

  // Phase 1 of replay: tuck badges behind trophy & un-scallop back into a clean circle
  if (elapsedMs < LEADERBOARD_HERO_RETRACT_MS) {
    const retractT = windowProgress(elapsedMs, 0, LEADERBOARD_HERO_RETRACT_MS)
    const pull = easeInBack(retractT, 0.72)
    const unScallop = 1 - easeInOutCubic(windowProgress(elapsedMs, 40, 320))
    const iconOut = 1 - easeInCubic(windowProgress(elapsedMs, 140, 200))
    const spread = Math.max(0, 1 - pull)

    const buildRetracted = (index: 0 | 1): HeroMotifMotionState => ({
      spread,
      scale: lerp(1, 0.4, easeInCubic(retractT)),
      opacity: clamp01((spread - 0.08) / 0.14),
      morph: 1,
      blobAngleDeg: index === 0 ? 8 : -12,
      iconReveal: iconOut,
      colorShift: 1,
      floatY: 0,
    })

    return {
      trophyScallop: unScallop,
      trophyAngleDeg: lerp(0, -34, easeInOutCubic(retractT)),
      trophyBadgeScale: lerp(1, 0.94, easeInOutCubic(retractT)),
      trophyIconScale: lerp(1, 0.9, easeInOutCubic(retractT)),
      trophyIconRotateDeg: 0,
      motifs: [buildRetracted(0), buildRetracted(1)],
      done: false,
    }
  }

  // Brief clean-circle beat before bursting out again
  if (elapsedMs < LEADERBOARD_HERO_REPLAY_OFFSET_MS) {
    const hidden: HeroMotifMotionState = {
      spread: 0,
      scale: 0.24,
      opacity: 0,
      morph: 0,
      blobAngleDeg: 0,
      iconReveal: 0,
      colorShift: 0,
      floatY: 0,
    }
    return {
      trophyScallop: 0,
      trophyAngleDeg: -34,
      trophyBadgeScale: 0.9,
      trophyIconScale: 0.85,
      trophyIconRotateDeg: 0,
      motifs: [hidden, hidden],
      done: false,
    }
  }

  return evaluateIntroFrame(elapsedMs - LEADERBOARD_HERO_REPLAY_OFFSET_MS)
}
