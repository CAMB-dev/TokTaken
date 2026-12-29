import { chmod, mkdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { CODEX_RUNNER_FILENAME, CODEX_WINDOWS_RUNNER_FILENAME } from './types.js'

export type JsonObject = Record<string, unknown>

export interface CodexHookEntrySpec {
  event: string
  command: string
  timeoutSeconds: number
}

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** A hook entry is TokTaken-managed iff its command invokes our managed runner script. */
export function isTokTakenCodexHookCommand(hook: unknown): boolean {
  return managedRunner(hook) !== undefined
}

function managedRunner(hook: unknown): string | undefined {
  if (!isObject(hook) || typeof hook.command !== 'string') return undefined
  const filename = hook.command.trim().match(/(?:^|[\\/'"\s])([^\\/'"\s]+)['"]?(?:\s+\w+)?$/)?.[1]
  if (filename === CODEX_RUNNER_FILENAME || filename === CODEX_WINDOWS_RUNNER_FILENAME) {
    return filename
  }
  return undefined
}

function stripTokTaken(groups: readonly unknown[]): { groups: unknown[]; removed: number } {
  let removed = 0
  const out: unknown[] = []
  for (const group of groups) {
    if (!isObject(group) || !Array.isArray(group.hooks)) {
      out.push(group)
      continue
    }
    const kept = group.hooks.filter((hook) => !isTokTakenCodexHookCommand(hook))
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
 * Adds (or updates) one TokTaken hook entry per Codex lifecycle event in `<codexHome>/hooks.json`
 * while preserving every other user-configured hook and key. Re-running with the same spec is a no-op.
 */
export function mergeTokTakenCodexHooks(
  hooksConfig: JsonObject,
  entries: readonly CodexHookEntrySpec[]
): { config: JsonObject; changed: boolean } {
  if (hooksConfig.hooks !== undefined && !isObject(hooksConfig.hooks)) {
    throw new Error('Codex hooks.json "hooks" is not an object; refusing to modify it.')
  }
  const hooks: JsonObject = { ...((hooksConfig.hooks as JsonObject | undefined) ?? {}) }
  for (const entry of entries) {
    const existing = hooks[entry.event]
    if (existing !== undefined && !Array.isArray(existing)) {
      throw new Error(
        `Codex hooks.json "hooks.${entry.event}" is not an array; refusing to modify it.`
      )
    }
    const { groups } = stripTokTaken(existing ?? [])
    groups.push({
      hooks: [{ type: 'command', command: entry.command, timeout: entry.timeoutSeconds }],
    })
    hooks[entry.event] = groups
  }
  const next: JsonObject = { ...hooksConfig, hooks }
  return { config: next, changed: JSON.stringify(next) !== JSON.stringify(hooksConfig) }
}

/** Removes only TokTaken-managed hook entries, dropping empty containers cleanly. */
export function pruneTokTakenCodexHooks(hooksConfig: JsonObject): {
  config: JsonObject
  removed: number
} {
  if (!isObject(hooksConfig.hooks)) return { config: hooksConfig, removed: 0 }
  const hooks: JsonObject = { ...hooksConfig.hooks }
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
  if (removed === 0) return { config: hooksConfig, removed }
  const next: JsonObject = { ...hooksConfig }
  if (Object.keys(hooks).length > 0) {
    next.hooks = hooks
  } else {
    delete next.hooks
  }
  return { config: next, removed }
}

export function listInstalledTokTakenCodexEvents(
  hooksConfig: JsonObject,
  runner?: string
): string[] {
  if (!isObject(hooksConfig.hooks)) return []
  const events: string[] = []
  for (const [event, groups] of Object.entries(hooksConfig.hooks)) {
    if (!Array.isArray(groups)) continue
    const found = groups.some(
      (group) =>
        isObject(group) &&
        Array.isArray(group.hooks) &&
        group.hooks.some((hook) =>
          runner ? managedRunner(hook) === runner : isTokTakenCodexHookCommand(hook)
        )
    )
    if (found) events.push(event)
  }
  return events
}

/** Reads hooks.json; throws (rather than clobbering) if the file exists but is invalid JSON. */
export async function readHooksConfigFile(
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
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(`Cannot parse ${filePath} as JSON; refusing to modify it.`)
  }
  if (!isObject(parsed)) {
    throw new Error(`${filePath} does not contain a JSON object; refusing to modify it.`)
  }
  return { config: parsed, existed: true }
}

/** Atomic write (tmp + rename) that follows symlinks and preserves file mode. */
export async function writeHooksConfigFile(filePath: string, config: JsonObject): Promise<void> {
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
