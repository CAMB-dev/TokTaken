import { emitKeypressEvents, type Key } from 'node:readline'
import { PromptCancelledError, type TerminalInputStream, type TerminalOutputStream } from './prompts.js'
import type { CliUi } from './ui.js'

const ALT_SCREEN_ENTER = '\x1b[?1049h'
const ALT_SCREEN_LEAVE = '\x1b[?1049l'
const CLEAR_HOME = '\x1b[2J\x1b[H'
const SHOW_CURSOR = '\x1b[?25h'
const HIDE_CURSOR = '\x1b[?25l'

export interface TerminalViewportOptions {
  enabled: boolean
  writeOut: (chunk: string) => void
  input?: TerminalInputStream
  output?: TerminalOutputStream
}

export interface TerminalViewport {
  readonly enabled: boolean
  enter(): void
  clear(): void
  leave(): void
  waitForContinue(ui: CliUi, hint?: string): Promise<void>
}

/**
 * Manages a full-screen terminal viewport (alternate screen buffer + instant clear-to-home
 * on every view transition) so interactive TUI flows behave like a single-page application
 * without stacking stale menus in scrollback. Automatically degrades to a no-op when
 * running under non-TTY pipes or unit test stdout capture.
 */
export function createTerminalViewport(options: TerminalViewportOptions): TerminalViewport {
  const { enabled, writeOut } = options
  const input: TerminalInputStream = options.input ?? process.stdin
  const output: TerminalOutputStream = options.output ?? process.stdout

  let active = false

  const onProcessExit = () => {
    if (!active) return
    active = false
    try {
      output.write(`${SHOW_CURSOR}${ALT_SCREEN_LEAVE}`)
    } catch {
      // Ignore stream teardown errors during process exit.
    }
  }

  return {
    enabled,

    enter() {
      if (!enabled || active) return
      active = true
      process.on('exit', onProcessExit)
      writeOut(`${ALT_SCREEN_ENTER}${CLEAR_HOME}`)
    },

    clear() {
      if (!enabled) return
      writeOut(CLEAR_HOME)
    },

    leave() {
      if (!enabled || !active) return
      active = false
      process.off('exit', onProcessExit)
      writeOut(`${SHOW_CURSOR}${ALT_SCREEN_LEAVE}`)
    },

    async waitForContinue(ui: CliUi, hint = '按 Enter 或任意键返回主界面'): Promise<void> {
      if (!enabled || !input.isTTY) {
        writeOut(`${ui.footer()}\n`)
        return
      }

      writeOut(`${ui.railLine()}\n${ui.footer(hint)}\n`)

      await new Promise<void>((resolve, reject) => {
        emitKeypressEvents(input)
        const wasRaw = Boolean(input.isRaw)
        if (typeof input.setRawMode === 'function') {
          input.setRawMode(true)
        }
        input.resume()
        if (output.isTTY) {
          output.write(HIDE_CURSOR)
        }

        const cleanup = () => {
          input.removeListener('keypress', onKeypress)
          if (typeof input.setRawMode === 'function') {
            input.setRawMode(wasRaw)
          }
          if (output.isTTY) {
            output.write(SHOW_CURSOR)
          }
          input.pause()
        }

        const onKeypress = (_str: string | undefined, key: Key | undefined) => {
          cleanup()
          if (key?.ctrl && key.name === 'c') {
            reject(new PromptCancelledError())
            return
          }
          resolve()
        }

        input.on('keypress', onKeypress)
      })
    },
  }
}
