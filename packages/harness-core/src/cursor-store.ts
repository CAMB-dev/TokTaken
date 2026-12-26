import crypto from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type {
  CursorStoreLike,
  HarnessCursorState,
  HarnessId,
  SessionCursor,
} from './types.js'

const MAX_SESSIONS_PER_HARNESS = 500

/**
 * Persists per-harness, per-session reporting watermarks so incremental hooks and
 * offline sync never re-report already-ingested steps.
 */
export class FileCursorStore implements CursorStoreLike {
  private readonly cursorDir: string

  constructor(cursorDir: string) {
    this.cursorDir = cursorDir
  }

  async getSession(harness: HarnessId, sessionId: string): Promise<SessionCursor | null> {
    const state = await this.readState(harness)
    return state.sessions[sessionId] ?? null
  }

  async setSessions(harness: HarnessId, cursors: readonly SessionCursor[]): Promise<void> {
    if (cursors.length === 0) return
    const state = await this.readState(harness)
    for (const cursor of cursors) {
      const existing = state.sessions[cursor.sessionId]
      if (!existing || cursor.lastStepIndex >= existing.lastStepIndex) {
        state.sessions[cursor.sessionId] = cursor
      }
    }
    this.pruneOldSessions(state)
    await this.writeState(harness, state)
  }

  private filePathFor(harness: HarnessId): string {
    const safeName = harness.replace(/[^a-zA-Z0-9._-]/g, '_')
    return path.join(this.cursorDir, `${safeName}.json`)
  }

  private async readState(harness: HarnessId): Promise<HarnessCursorState> {
    try {
      const raw = await readFile(this.filePathFor(harness), 'utf8')
      const parsed = JSON.parse(raw) as Partial<HarnessCursorState>
      if (parsed && parsed.version === 1 && parsed.sessions && typeof parsed.sessions === 'object') {
        return { version: 1, sessions: { ...parsed.sessions } }
      }
    } catch {
      // Missing or corrupted cursor file starts fresh.
    }
    return { version: 1, sessions: {} }
  }

  private async writeState(harness: HarnessId, state: HarnessCursorState): Promise<void> {
    await mkdir(this.cursorDir, { recursive: true, mode: 0o700 })
    const target = this.filePathFor(harness)
    const temp = `${target}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
    await writeFile(temp, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    await rename(temp, target)
  }

  private pruneOldSessions(state: HarnessCursorState): void {
    const entries = Object.entries(state.sessions)
    if (entries.length <= MAX_SESSIONS_PER_HARNESS) return
    entries.sort((a, b) => Date.parse(b[1].updatedAt) - Date.parse(a[1].updatedAt))
    state.sessions = Object.fromEntries(entries.slice(0, MAX_SESSIONS_PER_HARNESS))
  }
}
