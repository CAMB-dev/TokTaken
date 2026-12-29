import { formatJsPluginVersionHeader } from './version.js'

/** Standalone so Codex can launch it without a shell runtime or npm on PATH. */
export function buildWindowsRunner(
  cliEntryPath: string,
  pluginVersion: string,
  harnessId: string
): string {
  return `${formatJsPluginVersionHeader(pluginVersion)}
// Managed by TokTaken harness reporter (${harnessId}). Re-run toktaken install ${harnessId} to update.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function allowPulse() {
  const stamp = process.env.TOKTAKEN_PULSE_STAMP_FILE || join(tmpdir(), 'toktaken-codex-pulse.ts')
  const now = Math.floor(Date.now() / 1000)
  try {
    const last = Number(readFileSync(stamp, 'utf8'))
    if (now >= last && now - last < 3) return false
  } catch {}
  try { writeFileSync(stamp, now + '\\n') } catch {}
  return true
}

const harness = ${JSON.stringify(harnessId)}
const event = process.argv[2] || 'Stop'
const codex = harness === 'codex'
const pulse = event === (codex ? 'PostToolUse' : 'PostInvocation')
try {
  const cli = ${JSON.stringify(cliEntryPath)}
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  if (existsSync(cli) && (!codex || !pulse || allowPulse())) {
    const child = spawn(process.execPath, [cli, 'hook', harness, event], {
      detached: pulse,
      windowsHide: true,
      stdio: ['pipe', 'ignore', 'ignore'],
    })
    child.on('error', () => {})
    child.stdin.on('error', () => {})
    child.stdin.end(Buffer.concat(chunks))
    if (pulse) child.unref()
  }
} catch {}
process.stdout.write(!codex && event === 'Stop' ? '{"decision":"allow"}\\n' : '{}\\n')
`
}
