export const TOKTAKEN_CLIENT_VERSION_HEADER = 'x-toktaken-client-version'
export const CLI_VERSION_ENDPOINT_PATH = '/api/v1/cli/version'

export interface CliVersionInfoResponse {
  /** Published npm package name for the CLI */
  packageName: string
  /** Latest available CLI / reporter version */
  latestVersion: string
  /** Optional minimum recommended/supported version; versions below this set `updateRequired: true` */
  minSupportedVersion: string | null
  /** Recommended shell command to upgrade the CLI */
  upgradeCommand: string
  /** Optional URL pointing to release notes or changelog */
  releaseNotesUrl: string | null
  /** Optional server-provided announcement or upgrade notice */
  message: string | null
  /** Caller's reported current version (from `?current=` or client headers), if valid */
  currentVersion: string | null
  /** True when `currentVersion` is valid and strictly older than `latestVersion` */
  updateAvailable: boolean
  /** True when `currentVersion` and `minSupportedVersion` are valid and `currentVersion < minSupportedVersion` */
  updateRequired: boolean
  /** ISO-8601 server timestamp when this version check was evaluated */
  checkedAt: string
}

const CLIENT_VERSION_MAX_LENGTH = 64
const SEMVER_PATTERN =
  /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
const USER_AGENT_VERSION_PATTERN =
  /toktaken-(?:harness-(?:reporter|relay)|cli)\/(v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)/i

export interface ParsedSemver {
  major: number
  minor: number
  patch: number
  prerelease: readonly string[]
}

/**
 * Normalizes a reported CLI / reporter version string (strips optional leading `v`,
 * validates safe semver syntax, caps length). Returns `null` if invalid or empty.
 */
export function normalizeClientVersion(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') {
    return null
  }
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > CLIENT_VERSION_MAX_LENGTH) {
    return null
  }
  const match = SEMVER_PATTERN.exec(trimmed)
  if (!match) {
    return null
  }
  const [, major, minor, patch, prerelease, build] = match
  const base = `${Number(major)}.${Number(minor)}.${Number(patch)}`
  const withPre = prerelease ? `${base}-${prerelease}` : base
  const normalized = build ? `${withPre}+${build}` : withPre
  return normalized.length <= CLIENT_VERSION_MAX_LENGTH ? normalized : null
}

/**
 * Extracts a normalized TokTaken client/reporter version from request headers:
 * prefers explicit `X-TokTaken-Client-Version`, falling back to parsing
 * `toktaken-harness-reporter/<ver>`, `toktaken-harness-relay/<ver>`, or `toktaken-cli/<ver>`
 * from `User-Agent` for backward compatibility with older clients.
 */
export function extractClientVersionFromHeaders(
  versionHeader?: string | null,
  userAgentHeader?: string | null
): string | null {
  const fromExplicit = normalizeClientVersion(versionHeader)
  if (fromExplicit) {
    return fromExplicit
  }

  if (typeof userAgentHeader === 'string' && userAgentHeader.trim().length > 0) {
    const match = USER_AGENT_VERSION_PATTERN.exec(userAgentHeader)
    if (match?.[1]) {
      return normalizeClientVersion(match[1])
    }
  }

  return null
}

export function parseSemverVersion(raw: string | null | undefined): ParsedSemver | null {
  const normalized = normalizeClientVersion(raw)
  if (!normalized) {
    return null
  }
  const match = SEMVER_PATTERN.exec(normalized)
  if (!match) {
    return null
  }
  const [, major, minor, patch, prerelease] = match
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: prerelease ? prerelease.split('.') : [],
  }
}

/**
 * Compares two SemVer 2.0.0 version strings.
 * Returns `-1` if `a < b`, `0` if `a == b`, `1` if `a > b`, or `null` if either is invalid.
 */
export function compareSemverVersions(
  a: string | null | undefined,
  b: string | null | undefined
): -1 | 0 | 1 | null {
  const pa = parseSemverVersion(a)
  const pb = parseSemverVersion(b)
  if (!pa || !pb) {
    return null
  }

  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1

  const aPre = pa.prerelease
  const bPre = pb.prerelease
  if (aPre.length === 0 && bPre.length === 0) return 0
  if (aPre.length === 0) return 1
  if (bPre.length === 0) return -1

  const maxLen = Math.max(aPre.length, bPre.length)
  for (let i = 0; i < maxLen; i += 1) {
    const aId = aPre[i]
    const bId = bPre[i]
    if (aId === undefined) return -1
    if (bId === undefined) return 1
    if (aId === bId) continue

    const aNum = /^\d+$/.test(aId) ? Number(aId) : null
    const bNum = /^\d+$/.test(bId) ? Number(bId) : null
    if (aNum !== null && bNum !== null) {
      return aNum < bNum ? -1 : 1
    }
    if (aNum !== null) return -1
    if (bNum !== null) return 1
    return aId < bId ? -1 : 1
  }

  return 0
}
