import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { resolveReporterPaths } from './paths.js'
import type {
  ReporterPaths,
  ResolvedReporterConfig,
  StoredReporterConfig,
} from './types.js'

export const DEFAULT_API_URL = 'http://localhost:3333'
export const DEFAULT_TIMEOUT_MS = 5_000

export interface LoadConfigOptions {
  paths?: ReporterPaths
  env?: NodeJS.ProcessEnv
}

export async function readStoredConfig(
  paths: ReporterPaths = resolveReporterPaths()
): Promise<StoredReporterConfig> {
  try {
    const raw = await readFile(paths.configFile, 'utf8')
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return parsed as StoredReporterConfig
  } catch {
    return {}
  }
}

export async function writeStoredConfig(
  config: StoredReporterConfig,
  paths: ReporterPaths = resolveReporterPaths()
): Promise<void> {
  await mkdir(paths.configDir, { recursive: true, mode: 0o700 })
  const tempPath = `${paths.configFile}.${process.pid}.${Date.now()}.tmp`
  const content = `${JSON.stringify(config, null, 2)}\n`
  await writeFile(tempPath, content, { encoding: 'utf8', mode: 0o600 })
  await chmod(tempPath, 0o600).catch(() => undefined)
  await rename(tempPath, paths.configFile)
}

export async function updateStoredConfig(
  patch: Partial<StoredReporterConfig>,
  paths: ReporterPaths = resolveReporterPaths()
): Promise<StoredReporterConfig> {
  const existing = await readStoredConfig(paths)
  const next: StoredReporterConfig = { ...existing }

  if (patch.apiUrl !== undefined) {
    const normalized = normalizeApiUrl(patch.apiUrl)
    if (normalized) {
      next.apiUrl = normalized
    } else {
      delete next.apiUrl
    }
  }
  if (patch.deviceKey !== undefined) {
    const trimmed = patch.deviceKey.trim()
    if (trimmed) {
      next.deviceKey = trimmed
    } else {
      delete next.deviceKey
    }
  }
  if (patch.disabled !== undefined) {
    next.disabled = patch.disabled
  }
  if (patch.debug !== undefined) {
    next.debug = patch.debug
  }
  if (patch.timeoutMs !== undefined && Number.isFinite(patch.timeoutMs) && patch.timeoutMs > 0) {
    next.timeoutMs = Math.round(patch.timeoutMs)
  }
  if (patch.harnessOptions !== undefined) {
    next.harnessOptions = {
      ...(existing.harnessOptions ?? {}),
      ...patch.harnessOptions,
    }
  }

  await writeStoredConfig(next, paths)
  return next
}

export async function loadReporterConfig(
  options: LoadConfigOptions = {}
): Promise<ResolvedReporterConfig> {
  const env = options.env ?? process.env
  const paths = options.paths ?? resolveReporterPaths({ env })
  const stored = await readStoredConfig(paths)

  const envApiUrl = normalizeApiUrl(env.TOKTAKEN_API_URL)
  const fileApiUrl = normalizeApiUrl(stored.apiUrl)
  const apiUrl = envApiUrl ?? fileApiUrl ?? DEFAULT_API_URL
  const apiUrlSource = envApiUrl ? 'env' : fileApiUrl ? 'file' : 'default'

  const envDeviceKey = normalizeSecret(env.TOKTAKEN_DEVICE_KEY)
  const fileDeviceKey = normalizeSecret(stored.deviceKey)
  const deviceKey = envDeviceKey ?? fileDeviceKey ?? null
  const deviceKeySource = envDeviceKey ? 'env' : fileDeviceKey ? 'file' : 'none'

  const disabled = parseEnvBoolean(env.TOKTAKEN_DISABLED) ?? Boolean(stored.disabled)
  const debug = parseEnvBoolean(env.TOKTAKEN_DEBUG) ?? Boolean(stored.debug)
  const timeoutMs = parseTimeoutMs(env.TOKTAKEN_TIMEOUT_MS) ?? stored.timeoutMs ?? DEFAULT_TIMEOUT_MS

  return {
    apiUrl,
    deviceKey,
    disabled,
    debug,
    timeoutMs,
    harnessOptions: stored.harnessOptions ?? {},
    sources: {
      apiUrl: apiUrlSource,
      deviceKey: deviceKeySource,
    },
  }
}

export function maskDeviceKey(key: string | null | undefined): string {
  if (!key) return '(not set)'
  if (key.length <= 12) return `${key.slice(0, 4)}***`
  return `${key.slice(0, 10)}…${key.slice(-4)}`
}

export function normalizeApiUrl(raw: string | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null
    }
    return trimmed
  } catch {
    return null
  }
}

function normalizeSecret(raw: string | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : null
}

function parseEnvBoolean(raw: string | undefined): boolean | undefined {
  if (!raw) return undefined
  const normalized = raw.trim().toLowerCase()
  if (normalized === '1' || normalized === 'true' || normalized === 'yes') return true
  if (normalized === '0' || normalized === 'false' || normalized === 'no') return false
  return undefined
}

function parseTimeoutMs(raw: string | undefined): number | undefined {
  if (!raw) return undefined
  const parsed = Number(raw)
  if (Number.isFinite(parsed) && parsed >= 250 && parsed <= 60_000) {
    return Math.round(parsed)
  }
  return undefined
}

export function resolveConfigFileDir(paths: ReporterPaths): string {
  return path.dirname(paths.configFile)
}
