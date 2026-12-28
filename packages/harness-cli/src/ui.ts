export const CLI_VERSION = '0.2.0'
export const DEFAULT_CARD_OUTER_WIDTH = 78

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

// Matches standard CSI ANSI escape sequences (SGR colors, cursor visibility, erase).
const ANSI_ESCAPE_RE = /\x1b\[[0-9;?]*[A-Za-z]/g
const ANSI_TOKEN_RE = /(\x1b\[[0-9;]*m)/g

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
  /** Outer width of the 4-sided card (excluding 2-space left margin). */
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
  railLine(text?: string, continuationIndent?: number): string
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

export function resolveCardOuterWidth(explicitWidth?: number, columns?: number): number {
  if (typeof explicitWidth === 'number' && Number.isFinite(explicitWidth)) {
    return Math.max(58, Math.round(explicitWidth))
  }
  const termCols =
    columns ?? (process.stdout.isTTY ? process.stdout.columns : undefined)
  if (typeof termCols === 'number' && termCols > 0) {
    return Math.max(58, Math.min(DEFAULT_CARD_OUTER_WIDTH, termCols - 4))
  }
  return DEFAULT_CARD_OUTER_WIDTH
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

export function charDisplayWidth(ch: string): number {
  const code = ch.codePointAt(0) ?? 0
  if (code < 0x20 || code === 0x7f) return 0
  return isFullwidthCodePoint(code) ? 2 : 1
}

/**
 * Computes terminal column width accounting for East Asian Wide / Fullwidth CJK characters.
 */
export function displayWidth(text: string): number {
  const plain = stripAnsi(text)
  let width = 0
  for (const ch of plain) {
    width += charDisplayWidth(ch)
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

/**
 * Truncates an ANSI-styled string to fit within `maxWidth` display columns.
 */
export function truncateAnsiDisplay(text: string, maxWidth: number): string {
  if (displayWidth(text) <= maxWidth) {
    return text
  }
  if (maxWidth <= 3) {
    return '.'.repeat(Math.max(0, maxWidth))
  }
  const limit = maxWidth - 3
  const parts = text.split(ANSI_TOKEN_RE)
  let out = ''
  let width = 0
  let hasAnsi = false

  for (const part of parts) {
    if (!part) continue
    if (part.startsWith('\x1b[')) {
      out += part
      hasAnsi = true
      continue
    }
    for (const ch of part) {
      const w = charDisplayWidth(ch)
      if (width + w > limit) {
        return `${out}...${hasAnsi ? ANSI.reset : ''}`
      }
      out += ch
      width += w
    }
  }
  return `${out}...${hasAnsi ? ANSI.reset : ''}`
}

/**
 * Wraps an ANSI-styled string into lines of at most `maxWidth` display columns,
 * preserving active ANSI SGR codes across line breaks and padding every line to
 * exact `maxWidth` columns so right-hand box borders align to the exact character cell.
 */
export function wrapAndPadAnsiLines(
  text: string,
  maxWidth: number,
  continuationIndent = 0
): string[] {
  if (maxWidth <= 4) {
    return [padEndDisplay(stripAnsi(text).slice(0, Math.max(1, maxWidth)), Math.max(1, maxWidth))]
  }

  if (text.length === 0) {
    return [' '.repeat(maxWidth)]
  }

  if (displayWidth(text) <= maxWidth) {
    return [padEndDisplay(text, maxWidth)]
  }

  const clampedIndent = Math.min(Math.max(0, continuationIndent), Math.floor(maxWidth / 2))
  const indentPrefix = ' '.repeat(clampedIndent)

  const parts = text.split(ANSI_TOKEN_RE)
  const lines: string[] = []
  let activeSgr: string[] = []
  let currentLine = ''
  let currentWidth = 0

  const flushLine = () => {
    const closeReset = activeSgr.length > 0 ? ANSI.reset : ''
    const pad = ' '.repeat(Math.max(0, maxWidth - currentWidth))
    lines.push(`${currentLine}${closeReset}${pad}`)
    currentLine = `${indentPrefix}${activeSgr.join('')}`
    currentWidth = clampedIndent
  }

  for (const part of parts) {
    if (!part) continue
    if (part.startsWith('\x1b[')) {
      if (part === ANSI.reset) {
        activeSgr = []
      } else {
        activeSgr.push(part)
      }
      currentLine += part
      continue
    }

    for (const ch of part) {
      const w = charDisplayWidth(ch)
      if (currentWidth + w > maxWidth) {
        flushLine()
      }
      currentLine += ch
      currentWidth += w
    }
  }

  if (currentWidth > clampedIndent || lines.length === 0) {
    const closeReset = activeSgr.length > 0 ? ANSI.reset : ''
    const pad = ' '.repeat(Math.max(0, maxWidth - currentWidth))
    lines.push(`${currentLine}${closeReset}${pad}`)
  }

  return lines
}

export function formatFramedRow(
  useColor: boolean,
  outerWidth: number,
  content = '',
  continuationIndent = 0
): string {
  const border = useColor ? `${ANSI.dim}│${ANSI.reset}` : '│'
  const innerWidth = Math.max(10, outerWidth - 6)
  const wrapped = wrapAndPadAnsiLines(content, innerWidth, continuationIndent)
  return wrapped.map((line) => `  ${border}  ${line}  ${border}`).join('\n')
}

export function formatFramedHeader(
  useColor: boolean,
  outerWidth: number,
  corner: '╭' | '├' | '╰',
  endCorner: '╮' | '┤' | '╯',
  styledTitle?: string,
  styledRightHint?: string
): string {
  const paintDim = (s: string) => (useColor ? `${ANSI.dim}${s}${ANSI.reset}` : s)

  if (!styledTitle) {
    return `  ${paintDim(`${corner}${'─'.repeat(Math.max(2, outerWidth - 2))}${endCorner}`)}`
  }

  const maxTitleCols = outerWidth - 7
  const safeTitle =
    displayWidth(styledTitle) > maxTitleCols
      ? truncateAnsiDisplay(styledTitle, maxTitleCols)
      : styledTitle
  const titleWidth = displayWidth(safeTitle)

  if (styledRightHint) {
    const hintWidth = displayWidth(styledRightHint)
    if (titleWidth + hintWidth + 8 <= outerWidth) {
      const middleDashes = Math.max(2, outerWidth - titleWidth - hintWidth - 7)
      return `  ${paintDim(`${corner}─`)} ${safeTitle} ${paintDim('─'.repeat(middleDashes))} ${styledRightHint} ${paintDim(`─${endCorner}`)}`
    }
  }

  const dashCount = Math.max(2, outerWidth - titleWidth - 5)
  return `  ${paintDim(`${corner}─`)} ${safeTitle} ${paintDim(`${'─'.repeat(dashCount)}${endCorner}`)}`
}

export function createCliUi(options: CliUiOptions = {}): CliUi {
  const useColor = Boolean(options.useColor)
  const outerWidth = resolveCardOuterWidth(options.width)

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

  const row = (content = '', continuationIndent = 0): string =>
    formatFramedRow(useColor, outerWidth, content, continuationIndent)

  return {
    useColor,
    width: outerWidth,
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
      const topLine = formatFramedHeader(
        useColor,
        outerWidth,
        '╭',
        '╮',
        paint(ANSI.bold + ANSI.cyan, title)
      )
      if (!subtitle) {
        return topLine
      }
      return `${topLine}\n${row(paint(ANSI.dim, subtitle))}`
    },

    section(title: string, rightHint?: string): string {
      return formatFramedHeader(
        useColor,
        outerWidth,
        '├',
        '┤',
        paint(ANSI.bold, title),
        rightHint ? paint(ANSI.dim, rightHint) : undefined
      )
    },

    railLine(text?: string, continuationIndent = 0): string {
      return row(text ?? '', continuationIndent)
    },

    footer(hint?: string): string {
      return formatFramedHeader(
        useColor,
        outerWidth,
        '╰',
        '╯',
        hint ? paint(ANSI.dim, hint) : undefined
      )
    },

    rule(): string {
      return formatFramedHeader(useColor, outerWidth, '├', '┤')
    },

    box(lines: readonly string[], boxOptions: { title?: string; tone?: BoxTone } = {}): string {
      const tone = boxOptions.tone ?? 'cyan'
      const out: string[] = []
      if (boxOptions.title) {
        out.push(
          formatFramedHeader(
            useColor,
            outerWidth,
            '├',
            '┤',
            titleAccent(tone, boxOptions.title)
          )
        )
      } else {
        out.push(formatFramedHeader(useColor, outerWidth, '├', '┤'))
      }
      for (const line of lines) {
        out.push(row(line))
      }
      out.push(formatFramedHeader(useColor, outerWidth, '├', '┤'))
      return out.join('\n')
    },

    kvRows(
      rows: readonly KeyValueRow[],
      kvOptions: { rail?: boolean; sep?: ':' | '=' | ''; minKeyWidth?: number; indent?: number } = {}
    ): string {
      if (rows.length === 0) return ''
      const sep = kvOptions.sep ?? ':'
      const extraIndent =
        kvOptions.indent !== undefined && kvOptions.indent > 2
          ? ' '.repeat(kvOptions.indent - 2)
          : ''
      const keyWidth = Math.max(
        kvOptions.minKeyWidth ?? 0,
        ...rows.map((item) => displayWidth(item.key))
      )
      const divider = sep ? ` ${paint(ANSI.dim, sep)} ` : '   '
      const contIndent = displayWidth(extraIndent) + keyWidth + 3

      return rows
        .map((item) => {
          const paddedKey = padEndDisplay(item.key, keyWidth)
          return row(`${extraIndent}${paint(ANSI.dim, paddedKey)}${divider}${item.value}`, contIndent)
        })
        .join('\n')
    },

    statusLine(
      tone: 'success' | 'warn' | 'error' | 'info' | 'muted',
      text: string,
      indent = 0
    ): string {
      const extraPad = indent > 2 ? ' '.repeat(indent - 2) : ''
      const contIndent = extraPad.length + 2
      // Use strictly 1-cell non-emoji glyphs (`✓`, `!`, `✗`, `•`, `○`) so right border `│` never shifts.
      switch (tone) {
        case 'success':
          return row(`${extraPad}${paint(ANSI.green + ANSI.bold, '✓')} ${text}`, contIndent)
        case 'warn':
          return row(`${extraPad}${paint(ANSI.yellow + ANSI.bold, '!')} ${text}`, contIndent)
        case 'error':
          return row(`${extraPad}${paint(ANSI.red + ANSI.bold, '✗')} ${text}`, contIndent)
        case 'info':
          return row(`${extraPad}${paint(ANSI.cyan, '•')} ${text}`, contIndent)
        case 'muted':
          return row(`${extraPad}${paint(ANSI.dim, '○')} ${paint(ANSI.dim, text)}`, contIndent)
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
