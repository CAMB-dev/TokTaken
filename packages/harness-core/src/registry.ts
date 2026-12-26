import type { HarnessAdapter, HarnessId } from './types.js'

/**
 * Central registry for pluggable harness adapters (antigravity-cli, claude-code, codex, pi, opencode, ...).
 */
export class HarnessRegistry {
  private readonly adapters = new Map<HarnessId, HarnessAdapter>()

  register(adapter: HarnessAdapter): this {
    if (this.adapters.has(adapter.id)) {
      throw new Error(`Harness adapter "${adapter.id}" is already registered.`)
    }
    this.adapters.set(adapter.id, adapter)
    return this
  }

  get(id: HarnessId): HarnessAdapter | undefined {
    return this.adapters.get(id)
  }

  require(id: HarnessId): HarnessAdapter {
    const adapter = this.adapters.get(id)
    if (!adapter) {
      const available = this.list().map((item) => item.id).join(', ')
      throw new Error(
        `Unknown harness "${id}". Available harnesses: ${available || '(none)'}.`
      )
    }
    return adapter
  }

  list(): HarnessAdapter[] {
    return Array.from(this.adapters.values())
  }
}
