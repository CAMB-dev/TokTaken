import { chmod, mkdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  OPENCODE_HARNESS_ID,
  OPENCODE_PLUGIN_FILENAME,
  OPENCODE_PLUGIN_ID,
  OPENCODE_PLUGIN_MARKER,
} from './types.js'

export type JsonObject = Record<string, unknown>

/**
 * Generates a self-contained, fail-open OpenCode v2 plugin exporting `{ id, setup(ctx) }`.
 *
 * Subscribes to `ctx.event.subscribe()` for `session.idle` and `session.execution.*` terminal
 * events and triggers `toktaken hook opencode <event>` asynchronously without blocking OpenCode.
 */
export function buildOpenCodePluginSource(
  nodePath: string,
  cliEntryPath: string,
  dbPath?: string
): string {
  const serializedNode = JSON.stringify(nodePath)
  const serializedCli = JSON.stringify(cliEntryPath)
  const serializedHarness = JSON.stringify(OPENCODE_HARNESS_ID)
  const serializedPluginId = JSON.stringify(OPENCODE_PLUGIN_ID)
  const serializedDbPath = dbPath ? JSON.stringify(dbPath) : 'undefined'

  return `// ${OPENCODE_PLUGIN_MARKER}
// Managed by TokTaken harness reporter (${OPENCODE_HARNESS_ID}). Do not edit; re-run \`toktaken install ${OPENCODE_HARNESS_ID}\`.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const NODE_PATH = ${serializedNode}
const CLI_ENTRY_PATH = ${serializedCli}
const HARNESS_ID = ${serializedHarness}
const DB_PATH = ${serializedDbPath}

const TERMINAL_EVENTS = new Set([
  'session.idle',
  'session.execution.succeeded',
  'session.execution.failed',
  'session.execution.interrupted',
])

function dispatchHook(eventType, sessionId) {
  try {
    if (!sessionId || !existsSync(NODE_PATH) || !existsSync(CLI_ENTRY_PATH)) return
    const payload = JSON.stringify({
      event: eventType,
      sessionId,
      ...(DB_PATH ? { dbPath: DB_PATH } : {}),
    })
    const child = spawn(NODE_PATH, [CLI_ENTRY_PATH, 'hook', HARNESS_ID, eventType], {
      detached: true,
      stdio: ['pipe', 'ignore', 'ignore'],
      env: process.env,
    })
    child.on('error', () => {})
    if (child.stdin) {
      child.stdin.on('error', () => {})
      child.stdin.end(payload)
    }
    child.unref()
  } catch {
    // Fail open: never disrupt OpenCode.
  }
}

function extractSessionId(event) {
  if (!event || typeof event !== 'object') return undefined
  if (typeof event.sessionID === 'string' && event.sessionID) return event.sessionID
  if (typeof event.sessionId === 'string' && event.sessionId) return event.sessionId
  if (event.properties && typeof event.properties.sessionID === 'string') {
    return event.properties.sessionID
  }
  if (event.data && typeof event.data.sessionID === 'string') {
    return event.data.sessionID
  }
  return undefined
}

export default {
  id: ${serializedPluginId},
  setup(ctx) {
    if (!ctx?.event || typeof ctx.event.subscribe !== 'function') {
      return () => {}
    }
    const controller = new AbortController()
    const stream = ctx.event.subscribe({ signal: controller.signal })
    ;(async () => {
      try {
        for await (const event of stream) {
          const eventType = typeof event?.type === 'string' ? event.type : undefined
          if (!eventType || !TERMINAL_EVENTS.has(eventType)) continue
          const sessionId = extractSessionId(event)
          if (sessionId) {
            dispatchHook(eventType, sessionId)
          }
        }
      } catch {
        // Stream aborted or closed during reload/shutdown.
      }
    })()
    return () => {
      try {
        controller.abort()
      } catch {
        // Ignore abort errors on dispose.
      }
    }
  },
}
`
}

export function isTokTakenOpenCodePluginEntry(entry: unknown): boolean {
  if (typeof entry === 'string') {
    return entry.includes(OPENCODE_PLUGIN_FILENAME) || entry === OPENCODE_PLUGIN_ID
  }
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    const record = entry as Record<string, unknown>
    const candidate = record.target ?? record.path ?? record.id
    if (typeof candidate === 'string') {
      return candidate.includes(OPENCODE_PLUGIN_FILENAME) || candidate === OPENCODE_PLUGIN_ID
    }
  }
  return false
}

export function mergeTokTakenOpenCodePlugin(
  config: JsonObject,
  pluginPath: string
): { config: JsonObject; changed: boolean } {
  const existing = config.plugins
  if (existing !== undefined && !Array.isArray(existing)) {
    throw new Error('OpenCode config "plugins" is not an array; refusing to modify it.')
  }
  const kept = (existing ?? []).filter((entry) => !isTokTakenOpenCodePluginEntry(entry))
  const nextPlugins = [...kept, pluginPath]
  const next: JsonObject = { ...config, plugins: nextPlugins }
  return { config: next, changed: JSON.stringify(next) !== JSON.stringify(config) }
}

export function pruneTokTakenOpenCodePlugin(config: JsonObject): {
  config: JsonObject
  removed: number
} {
  if (!Array.isArray(config.plugins)) {
    return { config, removed: 0 }
  }
  const kept = config.plugins.filter((entry) => !isTokTakenOpenCodePluginEntry(entry))
  const removed = config.plugins.length - kept.length
  if (removed === 0) return { config, removed: 0 }
  const next: JsonObject = { ...config }
  if (kept.length > 0) {
    next.plugins = kept
  } else {
    delete next.plugins
  }
  return { config: next, removed }
}

export function hasTokTakenOpenCodePlugin(config: JsonObject): boolean {
  return Array.isArray(config.plugins) && config.plugins.some(isTokTakenOpenCodePluginEntry)
}

/**
 * Parses `opencode.json` (tolerating JSONC single-line comments and trailing commas,
 * which OpenCode's own config loader supports). Throws if the file is not a JSON object.
 */
export async function readOpenCodeConfigFile(
  filePath: string
): Promise<{ config: JsonObject; existed: boolean }> {
  let raw: string
  try {
    raw = await readFile(filePath, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { config: {}, existed: false }
    throw error
  }
  if (!raw.trim()) return { config: {}, existed: true }
  const stripped = stripJsonc(raw)
  let parsed: unknown
  try {
    parsed = JSON.parse(stripped)
  } catch {
    throw new Error(`Cannot parse ${filePath} as JSON/JSONC; refusing to modify it.`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${filePath} does not contain a JSON object; refusing to modify it.`)
  }
  return { config: parsed as JsonObject, existed: true }
}

export async function writeOpenCodeConfigFile(filePath: string, config: JsonObject): Promise<void> {
  const target = await realpath(filePath).catch(() => filePath)
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 })
  let mode = 0o600
  try {
    mode = (await stat(target)).mode & 0o777
  } catch {
    // New file: keep 0600.
  }
  const tmpPath = `${target}.toktaken-${process.pid}-${Date.now()}.tmp`
  await writeFile(tmpPath, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode })
  await chmod(tmpPath, mode)
  await rename(tmpPath, target)
}

/**
 * Strips JSONC `//` / `/* ... *\/` comments and trailing commas outside string literals.
 */
function stripJsonc(input: string): string {
  let out = ''
  let inString = false
  let escaped = false
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!
    const next = input[i + 1]
    if (inString) {
      out += ch
      if (escaped) {
        escaped = false
      } else if (ch === '\\') {
        escaped = true
      } else if (ch === '"') {
        inString = false
      }
      continue
    }
    if (ch === '"') {
      inString = true
      out += ch
      continue
    }
    if (ch === '/' && next === '/') {
      i += 2
      while (i < input.length && input[i] !== '\n') i += 1
      if (i < input.length) out += '\n'
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    out += ch
  }
  return out.replace(/,\s*([}\]])/g, '$1')
}
