export const CLI_VERSION = '0.2.0'

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
} as const

// Matches standard CSI SGR escape sequences.
const ANSI_ESCAPE_RE = /\x1b\[[0-9;]*m/g

export type BadgeTone = 'success' | 'warn' | 'error' | 'info' | 'muted'
export type BoxTone = 'cyan' | 'green' | 'yellow' | 'muted'

export interface CliUiOptions {
  useColor?: boolean
  width?: number
}

export interface KeyValueRow {
  key: string
  value: string
}

export interface CliUi {
  readonly useColor: boolean
  readonly width: number
  bold(text: string): string
  dim(text: string): string
  cyan(text: string): string
  green(text: string): string
  yellow(text: string): string
  red(text: string): string
  badge(label: string, tone?: BadgeTone): string
  banner(title: string, subtitle?: string): string
  section(title: string, rightHint?: string): string
  railLine(text?: string): string
  footer(hint?: string): string
  rule(): string
  box(lines: readonly string[], options?: { title?: string; tone?: BoxTone }): string
  kvRows(
    rows: readonly KeyValueRow[],
    options?: { rail?: boolean; sep?: ':' | '=' | ''; minKeyWidth?: number; indent?: number }
  ): string
  statusLine(
    tone: 'success' | 'warn' | 'error' | 'info' | 'muted',
    text: string,
    indent?: number
  ): string
}

export function resolveUseColor(options: {
  env?: NodeJS.ProcessEnv
  hasCustomStdout?: boolean
  isTTY?: boolean
}): boolean {
  if (options.hasCustomStdout) {
    return false
  }
  const env = options.env ?? process.env
  if (env.NO_COLOR || env.FORCE_COLOR === '0') {
    return false
  }
  const isTTY = options.isTTY ?? Boolean(process.stdout.isTTY)
  return isTTY
}

export function stripAnsi(text: string): string {
  return text.replace(ANSI_ESCAPE_RE, '')
}

/**
 * Computes terminal column width accounting for East Asian Wide / Fullwidth CJK characters.
 */
export function displayWidth(text: string): number {
  const plain = stripAnsi(text)
  let width = 0
  for (const ch of plain) {
    const code = ch.codePointAt(0) ?? 0
    if (code === 0) continue
    width += isFullwidthCodePoint(code) ? 2 : 1
  }
  return width
}

export function padEndDisplay(text: string, targetWidth: number): string {
  const current = displayWidth(text)
  if (current >= targetWidth) {
    return text
  }
  return `${text}${' '.repeat(targetWidth - current)}`
}

export function createCliUi(options: CliUiOptions = {}): CliUi {
  const useColor = Boolean(options.useColor)
  const baseWidth = Math.max(52, options.width ?? 68)

  const paint = (code: string, text: string): string =>
    useColor ? `${code}${text}${ANSI.reset}` : text

  const titleAccent = (tone: BoxTone, text: string): string => {
    switch (tone) {
      case 'cyan':
        return paint(ANSI.bold + ANSI.cyan, text)
      case 'green':
        return paint(ANSI.bold + ANSI.green, text)
      case 'yellow':
        return paint(ANSI.bold + ANSI.yellow, text)
      case 'muted':
        return paint(ANSI.bold, text)
    }
  }

  return {
    useColor,
    width: baseWidth,
    bold: (text) => paint(ANSI.bold, text),
    dim: (text) => paint(ANSI.dim, text),
    cyan: (text) => paint(ANSI.cyan, text),
    green: (text) => paint(ANSI.green, text),
    yellow: (text) => paint(ANSI.yellow, text),
    red: (text) => paint(ANSI.red, text),

    badge(label: string, tone: BadgeTone = 'muted'): string {
      const bracketed = `[${label}]`
      switch (tone) {
        case 'success':
          return paint(ANSI.green, bracketed)
        case 'warn':
          return paint(ANSI.yellow, bracketed)
        case 'error':
          return paint(ANSI.red, bracketed)
        case 'info':
          return paint(ANSI.cyan, bracketed)
        case 'muted':
          return paint(ANSI.dim, bracketed)
      }
    },

    banner(title: string, subtitle?: string): string {
      const dashCount = Math.max(4, baseWidth - 5 - displayWidth(title) - 1)
      const topLine = `  ${paint(ANSI.dim, '╭─')} ${paint(ANSI.bold + ANSI.cyan, title)} ${paint(
        ANSI.dim,
        '─'.repeat(dashCount)
      )}`
      if (!subtitle) {
        return topLine
      }
      return `${topLine}\n  ${paint(ANSI.dim, '│')}  ${paint(ANSI.dim, subtitle)}`
    },

    section(title: string, rightHint?: string): string {
      const titleWidth = displayWidth(title)
      if (rightHint) {
        const hintWidth = displayWidth(rightHint)
        const middleDashes = Math.max(3, baseWidth - 5 - titleWidth - hintWidth - 2)
        return `  ${paint(ANSI.dim, '├─')} ${paint(ANSI.bold, title)} ${paint(
          ANSI.dim,
          '─'.repeat(middleDashes)
        )} ${paint(ANSI.dim, rightHint)}`
      }
      const dashCount = Math.max(4, baseWidth - 5 - titleWidth - 1)
      return `  ${paint(ANSI.dim, '├─')} ${paint(ANSI.bold, title)} ${paint(
        ANSI.dim,
        '─'.repeat(dashCount)
      )}`
    },

    railLine(text?: string): string {
      if (!text) {
        return `  ${paint(ANSI.dim, '│')}`
      }
      return `  ${paint(ANSI.dim, '│')}  ${text}`
    },

    footer(hint?: string): string {
      if (!hint) {
        return `  ${paint(ANSI.dim, `╰${'─'.repeat(baseWidth - 3)}`)}`
      }
      return `  ${paint(ANSI.dim, '╰─')} ${paint(ANSI.dim, hint)}`
    },

    rule(): string {
      return `  ${paint(ANSI.dim, `├${'─'.repeat(baseWidth - 3)}`)}`
    },

    box(lines: readonly string[], boxOptions: { title?: string; tone?: BoxTone } = {}): string {
      const tone = boxOptions.tone ?? 'cyan'
      const title = boxOptions.title
      const titleWidth = title ? displayWidth(title) + 4 : 0
      const maxLineWidth =
        lines.length > 0 ? Math.max(...lines.map((line) => displayWidth(line))) : 0
      const innerWidth = Math.max(baseWidth - 8, maxLineWidth + 4, titleWidth + 4)

      const out: string[] = []
      if (title) {
        const dashCount = Math.max(2, innerWidth - displayWidth(title) - 3)
        out.push(
          `  ${paint(ANSI.dim, '│')}  ${paint(ANSI.dim, '╭─')} ${titleAccent(tone, title)} ${paint(
            ANSI.dim,
            `${'─'.repeat(dashCount)}╮`
          )}`
        )
      } else {
        out.push(`  ${paint(ANSI.dim, '│')}  ${paint(ANSI.dim, `╭${'─'.repeat(innerWidth)}╮`)}`)
      }

      for (const line of lines) {
        const padded = padEndDisplay(line, innerWidth - 4)
        out.push(
          `  ${paint(ANSI.dim, '│')}  ${paint(ANSI.dim, '│')}  ${padded}  ${paint(ANSI.dim, '│')}`
        )
      }

      out.push(`  ${paint(ANSI.dim, '│')}  ${paint(ANSI.dim, `╰${'─'.repeat(innerWidth)}╯`)}`)
      return out.join('\n')
    },

    kvRows(
      rows: readonly KeyValueRow[],
      kvOptions: { rail?: boolean; sep?: ':' | '=' | ''; minKeyWidth?: number; indent?: number } = {}
    ): string {
      if (rows.length === 0) return ''
      const rail = kvOptions.rail ?? true
      const sep = kvOptions.sep ?? ':'
      const indentSpaces = ' '.repeat(kvOptions.indent ?? 2)
      const keyWidth = Math.max(
        kvOptions.minKeyWidth ?? 0,
        ...rows.map((row) => displayWidth(row.key))
      )
      const prefix = rail ? `${indentSpaces}${paint(ANSI.dim, '│')}  ` : `${indentSpaces}   `

      return rows
        .map((row) => {
          const paddedKey = padEndDisplay(row.key, keyWidth)
          const divider = sep ? ` ${paint(ANSI.dim, sep)} ` : '   '
          return `${prefix}${paint(ANSI.dim, paddedKey)}${divider}${row.value}`
        })
        .join('\n')
    },

    statusLine(
      tone: 'success' | 'warn' | 'error' | 'info' | 'muted',
      text: string,
      indent = 0
    ): string {
      // Align with the 2-space rail spine when indent <= 2, or indent deeper inside rail blocks.
      const extraPad = indent > 2 ? ' '.repeat(indent - 2) : ''
      const railPrefix = `  ${paint(ANSI.dim, '│')}  ${extraPad}`
      switch (tone) {
        case 'success':
          return `${railPrefix}${paint(ANSI.green + ANSI.bold, '✔')} ${text}`
        case 'warn':
          return `${railPrefix}${paint(ANSI.yellow + ANSI.bold, '⚠')} ${text}`
        case 'error':
          return `${railPrefix}${paint(ANSI.red + ANSI.bold, '✖')} ${text}`
        case 'info':
          return `${railPrefix}${paint(ANSI.cyan, '•')} ${text}`
        case 'muted':
          return `${railPrefix}${paint(ANSI.dim, '○')} ${paint(ANSI.dim, text)}`
      }
    },
  }
}

function isFullwidthCodePoint(code: number): boolean {
  if (code < 0x1100) return false
  return (
    code <= 0x115f ||
    code === 0x2329 ||
    code === 0x232a ||
    (code >= 0x2e80 && code <= 0x3247 && code !== 0x303f) ||
    (code >= 0x3250 && code <= 0x4dbf) ||
    (code >= 0x4e00 && code <= 0xa4c6) ||
    (code >= 0xa960 && code <= 0xa97c) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe19) ||
    (code >= 0xfe30 && code <= 0xfe6b) ||
    (code >= 0xff01 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x1b000 && code <= 0x1b001) ||
    (code >= 0x1f200 && code <= 0x1f251) ||
    (code >= 0x20000 && code <= 0x3fffd)
  )
}
