import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { normalizeClientVersion } from '@toktaken/shared'

const FALLBACK_REPORTER_VERSION = '0.2.0'

/**
 * Resolves a package's own `version` field from its nearest `package.json`
 * relative to the compiled module (`dist/*.js` or `dist-test/src/*.js`).
 */
export function resolvePackageVersion(moduleMetaUrl: string, fallback = FALLBACK_REPORTER_VERSION): string {
  const candidates = [
    new URL('../package.json', moduleMetaUrl),
    new URL('../../package.json', moduleMetaUrl),
  ]

  for (const candidate of candidates) {
    try {
      const raw = readFileSync(fileURLToPath(candidate), 'utf8')
      const parsed = JSON.parse(raw) as { version?: unknown }
      const normalized =
        typeof parsed.version === 'string' ? normalizeClientVersion(parsed.version) : null
      if (normalized) {
        return normalized
      }
    } catch {
      // Try next candidate path.
    }
  }

  return normalizeClientVersion(fallback) ?? FALLBACK_REPORTER_VERSION
}

export const REPORTER_VERSION = resolvePackageVersion(import.meta.url, FALLBACK_REPORTER_VERSION)
