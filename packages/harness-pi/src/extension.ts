import { PI_EXTENSION_MARKER, PI_HARNESS_ID } from './types.js'

/**
 * Generates a zero-dependency, fail-open Pi auto-discovered extension (`.js`).
 *
 * Uses only Node built-ins (`node:child_process`, `node:fs`) so it loads cleanly across
 * both `@earendil-works/pi-coding-agent` and legacy `@mariozechner/pi-coding-agent`
 * without package-resolution conflicts.
 */
export function buildPiExtensionSource(nodePath: string, cliEntryPath: string): string {
  const serializedNode = JSON.stringify(nodePath)
  const serializedCli = JSON.stringify(cliEntryPath)
  const serializedHarness = JSON.stringify(PI_HARNESS_ID)

  return `// ${PI_EXTENSION_MARKER}
// Managed by TokTaken harness reporter (${PI_HARNESS_ID}). Do not edit; re-run \`toktaken install ${PI_HARNESS_ID}\`.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const NODE_PATH = ${serializedNode}
const CLI_ENTRY_PATH = ${serializedCli}
const HARNESS_ID = ${serializedHarness}

function reportPiHook(eventName, ctx) {
  try {
    if (!existsSync(NODE_PATH) || !existsSync(CLI_ENTRY_PATH)) return
    const sessionManager = ctx?.sessionManager
    const sessionFile =
      typeof sessionManager?.getSessionFile === 'function'
        ? sessionManager.getSessionFile()
        : undefined
    const sessionId =
      typeof sessionManager?.getSessionId === 'function'
        ? sessionManager.getSessionId()
        : undefined
    if (!sessionFile && !sessionId) return

    const payload = JSON.stringify({
      event: eventName,
      ...(sessionId ? { sessionId } : {}),
      ...(sessionFile ? { sessionFile } : {}),
      ...(typeof ctx?.cwd === 'string' && ctx.cwd ? { cwd: ctx.cwd } : {}),
      ...(typeof ctx?.model?.id === 'string' && ctx.model.id ? { model: ctx.model.id } : {}),
      ...(typeof ctx?.model?.provider === 'string' && ctx.model.provider
        ? { provider: ctx.model.provider }
        : {}),
      ...(typeof ctx?.thinkingLevel === 'string' && ctx.thinkingLevel
        ? { thinkingLevel: ctx.thinkingLevel }
        : {}),
    })

    const child = spawn(NODE_PATH, [CLI_ENTRY_PATH, 'hook', HARNESS_ID, eventName], {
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
    // Fail open: never interfere with Pi execution.
  }
}

export default function toktakenTelemetryExtension(pi) {
  if (!pi || typeof pi.on !== 'function') return
  pi.on('agent_end', (_event, ctx) => {
    reportPiHook('agent_end', ctx)
  })
  pi.on('session_shutdown', (_event, ctx) => {
    reportPiHook('session_shutdown', ctx)
  })
}
`
}
