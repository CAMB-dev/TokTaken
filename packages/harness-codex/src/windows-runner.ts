import type { CodexHookEvent } from './types.js'

// PowerShell treats curly single quotes as delimiters too.
function powerShellLiteral(value: string): string {
  return `'${value.replace(/['\u2018-\u201B]/g, '$&$&')}'`
}

export function windowsHookCommand(
  nodePath: string,
  runnerPath: string,
  event: CodexHookEvent
): string {
  return `& ${powerShellLiteral(nodePath)} ${powerShellLiteral(runnerPath)} ${event}`
}
