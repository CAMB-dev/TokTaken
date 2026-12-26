import { createAntigravityCliAdapter } from '@toktaken/harness-antigravity'
import { createClaudeCodeAdapter } from '@toktaken/harness-claude-code'
import { HarnessRegistry } from '@toktaken/harness-core'

/**
 * Builds the default TokTaken harness registry.
 * Future harnesses (codex-cli, codex-app, antigravity-app, pi, opencode)
 * register here with a single `.register(...)` call.
 */
export function createDefaultHarnessRegistry(options: { homeDir?: string } = {}): HarnessRegistry {
  const registry = new HarnessRegistry()
  registry.register(createAntigravityCliAdapter(options))
  registry.register(createClaudeCodeAdapter(options))
  return registry
}
