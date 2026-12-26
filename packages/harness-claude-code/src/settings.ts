import { chmod, mkdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { CLAUDE_CODE_RUNNER_FILENAME } from './types.js'

export type JsonObject = Record<string, unknown>

export interface HookEntrySpec {
  event: string
  command: string
  timeoutSeconds: number
}

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** A hook command is TokTaken-managed iff it invokes the managed runner script. */
export function isTokTakenHookCommand(hook: unknown): boolean {
  return (
    isObject(hook) &&
    typeof hook.command === 'string' &&
    hook.command.includes(CLAUDE_CODE_RUNNER_FILENAME)
  )
}

function stripTokTaken(groups: readonly unknown[]): { groups: unknown[]; removed: number } {
  let removed = 0
  const out: unknown[] = []
  for (const group of groups) {
    if (!isObject(group) || !Array.isArray(group.hooks)) {
      out.push(group)
      continue
    }
    const kept = group.hooks.filter((hook) => !isTokTakenHookCommand(hook))
    const delta = group.hooks.length - kept.length
    removed += delta
    if (delta === 0) {
      out.push(group)
    } else if (kept.length > 0) {
      out.push({ ...group, hooks: kept })
    }
  }
  return { groups: out, removed }
}

/**
 * Adds (or refreshes) exactly one TokTaken hook entry per event while preserving every
 * other setting and hook. Re-running with the same spec is a no-op.
 */
export function mergeTokTakenHooks(
  settings: JsonObject,
  entries: readonly HookEntrySpec[]
): { settings: JsonObject; changed: boolean } {
  if (settings.hooks !== undefined && !isObject(settings.hooks)) {
    throw new Error('Claude Code settings "hooks" is not an object; refusing to modify it.')
  }
  const hooks: JsonObject = { ...((settings.hooks as JsonObject | undefined) ?? {}) }
  for (const entry of entries) {
    const existing = hooks[entry.event]
    if (existing !== undefined && !Array.isArray(existing)) {
      throw new Error(
        `Claude Code settings "hooks.${entry.event}" is not an array; refusing to modify it.`
      )
    }
    const { groups } = stripTokTaken(existing ?? [])
    groups.push({
      hooks: [{ type: 'command', command: entry.command, timeout: entry.timeoutSeconds }],
    })
    hooks[entry.event] = groups
  }
  const next: JsonObject = { ...settings, hooks }
  return { settings: next, changed: JSON.stringify(next) !== JSON.stringify(settings) }
}

/** Removes only TokTaken-managed hook commands, dropping containers that become empty. */
export function pruneTokTakenHooks(settings: JsonObject): { settings: JsonObject; removed: number } {
  if (!isObject(settings.hooks)) return { settings, removed: 0 }
  const hooks: JsonObject = { ...settings.hooks }
  let removed = 0
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) continue
    const result = stripTokTaken(groups)
    if (result.removed === 0) continue
    removed += result.removed
    if (result.groups.length > 0) {
      hooks[event] = result.groups
    } else {
      delete hooks[event]
    }
  }
  if (removed === 0) return { settings, removed }
  const next: JsonObject = { ...settings }
  if (Object.keys(hooks).length > 0) {
    next.hooks = hooks
  } else {
    delete next.hooks
  }
  return { settings: next, removed }
}

export function listInstalledTokTakenEvents(settings: JsonObject): string[] {
  if (!isObject(settings.hooks)) return []
  const events: string[] = []
  for (const [event, groups] of Object.entries(settings.hooks)) {
    if (!Array.isArray(groups)) continue
    const found = groups.some(
      (group) => isObject(group) && Array.isArray(group.hooks) && group.hooks.some(isTokTakenHookCommand)
    )
    if (found) events.push(event)
  }
  return events
}

/** Reads settings.json; throws (rather than clobbering) when the file exists but is not a JSON object. */
export async function readSettingsFile(
  filePath: string
): Promise<{ settings: JsonObject; existed: boolean }> {
  let raw: string
  try {
    raw = await readFile(filePath, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { settings: {}, existed: false }
    throw error
  }
  if (!raw.trim()) return { settings: {}, existed: true }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(`Cannot parse ${filePath} as JSON; refusing to modify it.`)
  }
  if (!isObject(parsed)) {
    throw new Error(`${filePath} does not contain a JSON object; refusing to modify it.`)
  }
  return { settings: parsed, existed: true }
}

/** Atomic write (tmp + rename) that follows symlinks and preserves the existing file mode. */
export async function writeSettingsFile(filePath: string, settings: JsonObject): Promise<void> {
  const target = await realpath(filePath).catch(() => filePath)
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 })
  let mode = 0o600
  try {
    mode = (await stat(target)).mode & 0o777
  } catch {
    // New file: keep 0600.
  }
  const tmpPath = `${target}.toktaken-${process.pid}-${Date.now()}.tmp`
  await writeFile(tmpPath, `${JSON.stringify(settings, null, 2)}\n`, { encoding: 'utf8', mode })
  await chmod(tmpPath, mode)
  await rename(tmpPath, target)
}
