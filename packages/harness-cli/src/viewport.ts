import { emitKeypressEvents, type Key } from 'node:readline'
import { PromptCancelledError, type TerminalInputStream, type TerminalOutputStream } from './prompts.js'
import {
  buildSurfacePaletteFromBgRgb,
  resolveFallbackSurfacePalette,
  setActiveSurfacePalette,
  type CliUi,
} from './ui.js'

const ALT_SCREEN_ENTER = '\x1b[?1049h'
const ALT_SCREEN_LEAVE = '\x1b[?1049l'
const CLEAR_HOME = '\x1b[2J\x1b[H'
const SHOW_CURSOR = '\x1b[?25h'
const HIDE_CURSOR = '\x1b[?25l'
// Query OSC 11 (background RGB) followed immediately by DA1 (`\x1b[c`).
// All VT100/xterm terminals process escape sequences strictly FIFO and reply to DA1 (`\x1b[?...c`),
// acting as an exact end-of-reply fence across local PTYs, Electron/WebSocket xterm.js, tmux, and SSH
// so late OSC 11 bytes never leak into cooked TTY ECHO mode.
const OSC_11_AND_DA1_QUERY = '\x1b]11;?\x07\x1b[c'
const OSC_11_REPLY_RE =
  /\x1b\]11;rgb:([0-9a-fA-F]{1,4})\/([0-9a-fA-F]{1,4})\/([0-9a-fA-F]{1,4})(?:\x07|\x1b\\)/
const DA1_REPLY_RE = /\x1b\[\?[0-9;]*c/

let cachedThemeProbed = false

export function resetThemeProbeCache(): void {
  cachedThemeProbed = false
}

export interface TerminalViewportOptions {
  enabled: boolean
  writeOut: (chunk: string) => void
  env?: NodeJS.ProcessEnv
  input?: TerminalInputStream
  output?: TerminalOutputStream
}

export interface TerminalViewport {
  readonly enabled: boolean
  enter(): Promise<void>
  clear(): void
  leave(): void
  waitForContinue(ui: CliUi, hint?: string): Promise<void>
}

/**
 * Probes the terminal's actual background RGB via `OSC 11` (under 35ms) so subtle
 * tinted callout banners match both light and dark terminal themes seamlessly.
 */
export async function probeTerminalSurfaceTheme(options: {
  input?: TerminalInputStream
  output?: TerminalOutputStream
  env?: NodeJS.ProcessEnv
  timeoutMs?: number
} = {}): Promise<void> {
  const env = options.env ?? process.env
  if (cachedThemeProbed) return
  cachedThemeProbed = true

  setActiveSurfacePalette(resolveFallbackSurfacePalette(env))

  if (env.TOKTAKEN_THEME || env.NO_COLOR) {
    return
  }

  const input: TerminalInputStream = options.input ?? process.stdin
  const output: TerminalOutputStream = options.output ?? process.stdout
  const setRawMode = input.setRawMode?.bind(input)
  if (!input.isTTY || !output.isTTY || !setRawMode) {
    return
  }

  const timeoutMs = options.timeoutMs ?? 800

  await new Promise<void>((resolve) => {
    const wasRaw = Boolean(input.isRaw)
    let buffer = ''
    let finished = false

    const applyOscIfPresent = () => {
      const match = OSC_11_REPLY_RE.exec(buffer)
      if (match?.[1] && match[2] && match[3]) {
        const r = parseOscChannel(match[1])
        const g = parseOscChannel(match[2])
        const b = parseOscChannel(match[3])
        setActiveSurfacePalette(buildSurfacePaletteFromBgRgb(r, g, b))
      }
    }

    const finish = () => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      input.removeListener('data', onData)
      applyOscIfPresent()
      try {
        setRawMode(wasRaw)
      } catch {
        // Ignore raw mode restore errors.
      }
      input.pause()
      resolve()
    }

    const onData = (chunk: Buffer | string) => {
      buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8')
      // Wait until the trailing DA1 sentinel (`\x1b[?...c`) arrives so 100% of both
      // the OSC 11 reply and DA1 reply are consumed while raw mode (no-echo) is active.
      if (DA1_REPLY_RE.test(buffer)) {
        finish()
      }
    }

    const timer = setTimeout(finish, timeoutMs)

    try {
      setRawMode(true)
      input.resume()
      input.on('data', onData)
      output.write(OSC_11_AND_DA1_QUERY)
    } catch {
      finish()
    }
  })
}

function parseOscChannel(hex: string): number {
  const raw = Number.parseInt(hex, 16)
  if (!Number.isFinite(raw)) return 248
  if (hex.length === 4) {
    return Math.round(raw / 0x101)
  }
  if (hex.length === 2) {
    return raw
  }
  const max = (1 << (hex.length * 4)) - 1
  return Math.round((raw / max) * 255)
}

export function createTerminalViewport(options: TerminalViewportOptions): TerminalViewport {
  const { enabled, writeOut } = options
  const env = options.env ?? process.env
  const input: TerminalInputStream = options.input ?? process.stdin
  const output: TerminalOutputStream = options.output ?? process.stdout

  let active = false
  let initialRaw = false

  const onProcessExit = () => {
    if (!active) return
    active = false
    try {
      input.setRawMode?.(initialRaw)
    } catch {
      // Ignore raw mode teardown errors.
    }
    try {
      output.write(`${SHOW_CURSOR}${ALT_SCREEN_LEAVE}`)
    } catch {
      // Ignore stream teardown errors during process exit.
    }
  }

  return {
    enabled,

    async enter() {
      if (!enabled || active) {
        setActiveSurfacePalette(resolveFallbackSurfacePalette(env))
        return
      }
      await probeTerminalSurfaceTheme({ input, output, env })
      initialRaw = Boolean(input.isRaw)
      if (input.isTTY && typeof input.setRawMode === 'function') {
        try {
          input.setRawMode(true)
          input.pause()
        } catch {
          // Ignore raw mode errors on non-standard streams.
        }
      }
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
      if (input.isTTY && typeof input.setRawMode === 'function') {
        try {
          input.setRawMode(initialRaw)
          input.pause()
        } catch {
          // Ignore raw mode restore errors.
        }
      }
      writeOut(`${SHOW_CURSOR}${ALT_SCREEN_LEAVE}`)
    },

    async waitForContinue(ui: CliUi, hint = '按 Enter 或任意键返回主界面'): Promise<void> {
      if (!enabled || !input.isTTY) {
        writeOut(`${ui.railLine()}\n${ui.footer()}\n`)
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
