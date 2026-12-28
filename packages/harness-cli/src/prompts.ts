import { createInterface, emitKeypressEvents, type Key } from 'node:readline'
import {
  displayWidth,
  formatFramedHeader,
  formatFramedRow,
  formatTintedBannerBlock,
  padEndDisplay,
  resolveCardOuterWidth,
  truncateAnsiDisplay,
} from './ui.js'

export class PromptCancelledError extends Error {
  constructor(message = 'Cancelled by user.') {
    super(message)
    this.name = 'PromptCancelledError'
  }
}

export interface TextPromptOptions {
  message: string
  defaultValue?: string
  placeholder?: string
  validate?: (value: string) => string | null
}

export interface ConfirmPromptOptions {
  message: string
  defaultValue?: boolean
}

export interface SelectOption<T extends string = string> {
  value: T
  label: string
  hint?: string
  /** Inserts a subtle blank rail spacer row above this option (e.g. before Exit / Back). */
  dividerBefore?: boolean
}

export interface SelectPromptOptions<T extends string = string> {
  message: string
  hint?: string
  options: SelectOption<T>[]
  defaultValue?: T
  /** Show 1..9 index column (auto-enabled when 5 <= options.length <= 9 unless explicitly set). */
  numbered?: boolean
  /** Insert 1 blank breathing row between every option (auto-enabled when options.length <= 5). */
  spacious?: boolean
}

export interface MultiSelectOption<T extends string = string> {
  value: T
  label: string
  hint?: string
  checked?: boolean
}

export interface MultiSelectPromptOptions<T extends string = string> {
  message: string
  hint?: string
  options: MultiSelectOption<T>[]
  /** Insert 1 blank breathing row between every option (auto-enabled when options.length <= 5). */
  spacious?: boolean
}

export interface PromptAdapter {
  readonly isInteractive: boolean
  text(options: TextPromptOptions): Promise<string>
  confirm(options: ConfirmPromptOptions): Promise<boolean>
  select<T extends string = string>(options: SelectPromptOptions<T>): Promise<T>
  multiSelect<T extends string = string>(options: MultiSelectPromptOptions<T>): Promise<T[]>
}

export interface TerminalInputStream extends NodeJS.ReadableStream {
  isTTY?: boolean
  isRaw?: boolean
  setRawMode?: (mode: boolean) => void
}

export interface TerminalOutputStream extends NodeJS.WritableStream {
  isTTY?: boolean
  columns?: number
}

export interface TerminalPromptStreams {
  input?: TerminalInputStream
  output?: TerminalOutputStream
}

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  hideCursor: '\x1b[?25l',
  showCursor: '\x1b[?25h',
} as const

export function createTerminalPromptAdapter(streams: TerminalPromptStreams = {}): PromptAdapter {
  const input: TerminalInputStream = streams.input ?? process.stdin
  const output: TerminalOutputStream = streams.output ?? process.stdout
  const isInteractive = Boolean(input.isTTY && output.isTTY)

  return {
    isInteractive,
    text: (options) => runTextPrompt(options, { input, output }),
    confirm: (options) => runConfirmPrompt(options, { input, output }),
    select: (options) => runSelectPrompt(options, { input, output }),
    multiSelect: (options) => runMultiSelectPrompt(options, { input, output }),
  }
}

export async function runTextPrompt(
  options: TextPromptOptions,
  streams: TerminalPromptStreams = {}
): Promise<string> {
  const input: TerminalInputStream = streams.input ?? process.stdin
  const output: TerminalOutputStream = streams.output ?? process.stdout
  const useColor = shouldUseColor(output)
  const outerWidth = resolvePromptWidth(output)
  const blankRow = formatFramedRow(useColor, outerWidth)

  output.write(`${formatPromptHeader(useColor, outerWidth, options.message)}\n${blankRow}\n`)

  while (true) {
    const suffix = options.defaultValue
      ? ` ${paint(useColor, ANSI.dim, `(${options.defaultValue})`)}`
      : options.placeholder
        ? ` ${paint(useColor, ANSI.dim, `[${options.placeholder}]`)}`
        : ''
    const promptLine = `  ${paint(useColor, ANSI.dim, '│')}    ${paint(useColor, ANSI.cyan + ANSI.bold, '>')} ${suffix ? `${suffix.trim()} ` : ''}`

    const answer = await readSingleLine(input, output, promptLine)
    const resolved = answer.trim() || options.defaultValue || ''

    if (options.validate) {
      const err = options.validate(resolved)
      if (err) {
        if (output.isTTY) {
          output.write('\x1b[1A\r\x1b[2K')
        }
        output.write(
          `${formatFramedRow(useColor, outerWidth, `  ${paint(useColor, ANSI.red, `✗ ${err}`)}`, 4)}\n`
        )
        continue
      }
    }

    if (output.isTTY) {
      output.write('\x1b[1A\r\x1b[2K')
      output.write(
        `${formatFramedRow(
          useColor,
          outerWidth,
          `  ${paint(useColor, ANSI.green + ANSI.bold, '✓')} ${paint(useColor, ANSI.cyan, resolved)}`,
          4
        )}\n${blankRow}\n`
      )
    }

    return resolved
  }
}

export async function runConfirmPrompt(
  options: ConfirmPromptOptions,
  streams: TerminalPromptStreams = {}
): Promise<boolean> {
  const input: TerminalInputStream = streams.input ?? process.stdin
  const output: TerminalOutputStream = streams.output ?? process.stdout
  const useColor = shouldUseColor(output)
  const outerWidth = resolvePromptWidth(output)
  let value = options.defaultValue ?? false

  return new Promise<boolean>((resolve, reject) => {
    emitKeypressEvents(input)
    const wasRaw = Boolean(input.isRaw)
    if (typeof input.setRawMode === 'function') {
      input.setRawMode(true)
    }
    input.resume()
    if (output.isTTY) {
      output.write(ANSI.hideCursor)
    }

    let renderedLines = 0

    const clearRendered = () => {
      if (renderedLines > 0) {
        output.write(`\x1b[${renderedLines}A\r\x1b[J`)
        renderedLines = 0
      }
    }

    const render = () => {
      clearRendered()
      const blankRow = formatFramedRow(useColor, outerWidth)
      const yesPill = value
        ? paint(useColor, ANSI.cyan + ANSI.bold, '● 是 (Y)')
        : paint(useColor, ANSI.dim, '○ 是 (Y)')
      const noPill = !value
        ? paint(useColor, ANSI.cyan + ANSI.bold, '● 否 (N)')
        : paint(useColor, ANSI.dim, '○ 否 (N)')

      const lines = [
        ...formatPromptHeader(useColor, outerWidth, options.message).split('\n'),
        blankRow,
        ...formatFramedRow(useColor, outerWidth, `  ${yesPill}      ${noPill}`).split('\n'),
        blankRow,
        formatPromptFooter(
          useColor,
          outerWidth,
          '←/→ 切换 · Y/N 快捷选择 · Enter 确认 · Esc 取消'
        ),
      ]
      output.write(`${lines.join('\n')}\n`)
      renderedLines = lines.length
    }

    const cleanup = () => {
      input.removeListener('keypress', onKeypress)
      if (typeof input.setRawMode === 'function') {
        input.setRawMode(wasRaw)
      }
      if (output.isTTY) {
        output.write(ANSI.showCursor)
      }
      input.pause()
    }

    const finish = (confirmed: boolean) => {
      clearRendered()
      cleanup()
      output.write(
        formatCompletedPrompt(useColor, outerWidth, options.message, confirmed ? '是' : '否')
      )
      resolve(confirmed)
    }

    const onKeypress = (str: string | undefined, key: Key | undefined) => {
      if ((key?.ctrl && key.name === 'c') || key?.name === 'escape') {
        clearRendered()
        cleanup()
        reject(new PromptCancelledError())
        return
      }

      if (key?.name === 'return' || key?.name === 'enter' || str === '\r' || str === '\n') {
        finish(value)
        return
      }

      if (str === 'y' || str === 'Y') {
        finish(true)
        return
      }

      if (str === 'n' || str === 'N') {
        finish(false)
        return
      }

      if (
        key?.name === 'left' ||
        key?.name === 'right' ||
        key?.name === 'up' ||
        key?.name === 'down' ||
        key?.name === 'tab' ||
        key?.name === 'space' ||
        str === ' '
      ) {
        value = !value
        render()
      }
    }

    input.on('keypress', onKeypress)
    render()
  })
}

export async function runSelectPrompt<T extends string = string>(
  options: SelectPromptOptions<T>,
  streams: TerminalPromptStreams = {}
): Promise<T> {
  const input: TerminalInputStream = streams.input ?? process.stdin
  const output: TerminalOutputStream = streams.output ?? process.stdout
  const useColor = shouldUseColor(output)
  const outerWidth = resolvePromptWidth(output)

  if (options.options.length === 0) {
    throw new Error('Select prompt requires at least one option.')
  }

  const initialIdx =
    options.defaultValue !== undefined
      ? options.options.findIndex((item) => item.value === options.defaultValue)
      : -1
  let cursor = initialIdx >= 0 ? initialIdx : 0

  const showNumbers =
    options.numbered ?? (options.options.length >= 5 && options.options.length <= 9)
  const spacious = options.spacious ?? options.options.length <= 4
  const hasAnyHint = options.options.some((item) => Boolean(item.hint))
  const maxLabelWidth = Math.max(...options.options.map((item) => displayWidth(item.label)))
  const labelColWidth = hasAnyHint ? Math.min(34, maxLabelWidth + 4) : maxLabelWidth
  const contIndent = 2 + (showNumbers ? 4 : 2) + labelColWidth

  return new Promise<T>((resolve, reject) => {
    emitKeypressEvents(input)
    const wasRaw = Boolean(input.isRaw)
    if (typeof input.setRawMode === 'function') {
      input.setRawMode(true)
    }
    input.resume()
    if (output.isTTY) {
      output.write(ANSI.hideCursor)
    }

    let renderedLines = 0

    const clearRendered = () => {
      if (renderedLines > 0) {
        output.write(`\x1b[${renderedLines}A\r\x1b[J`)
        renderedLines = 0
      }
    }

    const render = () => {
      clearRendered()
      const blankRow = formatFramedRow(useColor, outerWidth)
      const lines: string[] = [
        ...formatPromptHeader(useColor, outerWidth, options.message).split('\n'),
        blankRow,
      ]

      for (const [idx, item] of options.options.entries()) {
        if (idx > 0 && (spacious || item.dividerBefore)) {
          lines.push(blankRow)
        }

        const isActive = idx === cursor
        const radio = isActive
          ? paint(useColor, ANSI.cyan + ANSI.bold, '●')
          : paint(useColor, ANSI.dim, '○')
        const numCol = showNumbers
          ? isActive
            ? ` ${paint(useColor, ANSI.cyan + ANSI.bold, String(idx + 1))} `
            : ` ${paint(useColor, ANSI.dim, String(idx + 1))} `
          : ' '

        const paddedLabel = item.hint ? padEndDisplay(item.label, labelColWidth) : item.label
        const styledLabel = isActive
          ? paint(useColor, ANSI.cyan + ANSI.bold, paddedLabel)
          : paddedLabel
        const styledHint = item.hint
          ? isActive
            ? item.hint
            : paint(useColor, ANSI.dim, item.hint)
          : ''

        const rowStr = formatFramedRow(
          useColor,
          outerWidth,
          `  ${radio}${numCol}${styledLabel}${styledHint}`,
          contIndent
        )
        lines.push(...rowStr.split('\n'))
      }

      lines.push(blankRow)
      const footerHint = (
        options.hint ??
        (showNumbers
          ? '↑/↓ 选择 · 1-9 定位 · Enter 确认 · Esc 取消'
          : '↑/↓ 选择 · Enter 确认 · Esc 取消')
      ).trim()
      lines.push(formatPromptFooter(useColor, outerWidth, footerHint))

      output.write(`${lines.join('\n')}\n`)
      renderedLines = lines.length
    }

    const cleanup = () => {
      input.removeListener('keypress', onKeypress)
      if (typeof input.setRawMode === 'function') {
        input.setRawMode(wasRaw)
      }
      if (output.isTTY) {
        output.write(ANSI.showCursor)
      }
      input.pause()
    }

    const onKeypress = (str: string | undefined, key: Key | undefined) => {
      if ((key?.ctrl && key.name === 'c') || key?.name === 'escape') {
        clearRendered()
        cleanup()
        reject(new PromptCancelledError())
        return
      }

      if (key?.name === 'up' || str === 'k') {
        cursor = (cursor - 1 + options.options.length) % options.options.length
        render()
        return
      }

      if (key?.name === 'down' || str === 'j') {
        cursor = (cursor + 1) % options.options.length
        render()
        return
      }

      if (str && /^[1-9]$/.test(str)) {
        const jumpIdx = Number(str) - 1
        if (jumpIdx < options.options.length) {
          cursor = jumpIdx
          render()
        }
        return
      }

      if (key?.name === 'return' || key?.name === 'enter' || str === '\r' || str === '\n') {
        const selected = options.options[cursor]!
        clearRendered()
        cleanup()
        output.write(formatCompletedPrompt(useColor, outerWidth, options.message, selected.label))
        resolve(selected.value)
      }
    }

    input.on('keypress', onKeypress)
    render()
  })
}

export async function runMultiSelectPrompt<T extends string = string>(
  options: MultiSelectPromptOptions<T>,
  streams: TerminalPromptStreams = {}
): Promise<T[]> {
  const input: TerminalInputStream = streams.input ?? process.stdin
  const output: TerminalOutputStream = streams.output ?? process.stdout
  const useColor = shouldUseColor(output)
  const outerWidth = resolvePromptWidth(output)

  if (options.options.length === 0) {
    return []
  }

  let cursor = 0
  const selected = new Set<T>(
    options.options.filter((item) => item.checked).map((item) => item.value)
  )
  const spacious = options.spacious ?? options.options.length <= 5
  const hasAnyHint = options.options.some((item) => Boolean(item.hint))
  const maxLabelWidth = Math.max(...options.options.map((item) => displayWidth(item.label)))
  const labelColWidth = hasAnyHint ? Math.min(44, maxLabelWidth + 4) : maxLabelWidth
  const contIndent = 8 + labelColWidth

  return new Promise<T[]>((resolve, reject) => {
    emitKeypressEvents(input)
    const wasRaw = Boolean(input.isRaw)
    if (typeof input.setRawMode === 'function') {
      input.setRawMode(true)
    }
    input.resume()
    if (output.isTTY) {
      output.write(ANSI.hideCursor)
    }

    let renderedLines = 0

    const clearRendered = () => {
      if (renderedLines > 0) {
        output.write(`\x1b[${renderedLines}A\r\x1b[J`)
        renderedLines = 0
      }
    }

    const render = () => {
      clearRendered()
      const blankRow = formatFramedRow(useColor, outerWidth)
      const lines: string[] = [
        ...formatPromptHeader(useColor, outerWidth, options.message).split('\n'),
        blankRow,
      ]

      for (const [idx, item] of options.options.entries()) {
        if (idx > 0 && spacious) {
          lines.push(blankRow)
        }

        const isActive = idx === cursor
        const isChecked = selected.has(item.value)
        const pointer = isActive ? paint(useColor, ANSI.cyan + ANSI.bold, '>') : ' '
        const checkbox = isChecked
          ? paint(useColor, ANSI.green + ANSI.bold, '[✓]')
          : isActive
            ? paint(useColor, ANSI.cyan, '[ ]')
            : paint(useColor, ANSI.dim, '[ ]')
        const paddedLabel = item.hint ? padEndDisplay(item.label, labelColWidth) : item.label
        const styledLabel = isActive
          ? paint(useColor, ANSI.cyan + ANSI.bold, paddedLabel)
          : paddedLabel
        const styledHint = item.hint
          ? isActive
            ? item.hint
            : paint(useColor, ANSI.dim, item.hint)
          : ''

        const rowStr = formatFramedRow(
          useColor,
          outerWidth,
          `  ${pointer} ${checkbox} ${styledLabel}${styledHint}`,
          contIndent
        )
        lines.push(...rowStr.split('\n'))
      }

      lines.push(blankRow)
      const footerHint = (
        options.hint ?? '↑/↓ 移动 · Space 勾选 · A 全选 · Enter 确认 · Esc 取消'
      ).trim()
      lines.push(formatPromptFooter(useColor, outerWidth, footerHint))

      output.write(`${lines.join('\n')}\n`)
      renderedLines = lines.length
    }

    const cleanup = () => {
      input.removeListener('keypress', onKeypress)
      if (typeof input.setRawMode === 'function') {
        input.setRawMode(wasRaw)
      }
      if (output.isTTY) {
        output.write(ANSI.showCursor)
      }
      input.pause()
    }

    const onKeypress = (str: string | undefined, key: Key | undefined) => {
      if ((key?.ctrl && key.name === 'c') || key?.name === 'escape') {
        clearRendered()
        cleanup()
        reject(new PromptCancelledError())
        return
      }

      if (key?.name === 'up' || str === 'k') {
        cursor = (cursor - 1 + options.options.length) % options.options.length
        render()
        return
      }

      if (key?.name === 'down' || str === 'j') {
        cursor = (cursor + 1) % options.options.length
        render()
        return
      }

      if (key?.name === 'space' || str === ' ') {
        const current = options.options[cursor]
        if (current) {
          if (selected.has(current.value)) {
            selected.delete(current.value)
          } else {
            selected.add(current.value)
          }
          render()
        }
        return
      }

      if (str === 'a' || str === 'A') {
        if (selected.size === options.options.length) {
          selected.clear()
        } else {
          for (const item of options.options) {
            selected.add(item.value)
          }
        }
        render()
        return
      }

      if (key?.name === 'return' || key?.name === 'enter' || str === '\r' || str === '\n') {
        const orderedSelection = options.options
          .filter((item) => selected.has(item.value))
          .map((item) => item.value)
        const summaryLabels = options.options
          .filter((item) => selected.has(item.value))
          .map((item) => item.label.replace(/\s*\([^)]+\)$/, ''))

        clearRendered()
        cleanup()
        const summaryText =
          summaryLabels.length > 0 ? summaryLabels.join(', ') : '未选择任何项'
        output.write(formatCompletedPrompt(useColor, outerWidth, options.message, summaryText))
        resolve(orderedSelection)
      }
    }

    input.on('keypress', onKeypress)
    render()
  })
}

function resolvePromptWidth(output: TerminalOutputStream): number {
  return resolveCardOuterWidth(undefined, output.columns)
}

function formatPromptHeader(useColor: boolean, outerWidth: number, message: string): string {
  return formatTintedBannerBlock(useColor, outerWidth, message)
}

function formatPromptFooter(useColor: boolean, outerWidth: number, hint: string): string {
  return formatFramedHeader(useColor, outerWidth, '╰', '╯', paint(useColor, ANSI.dim, hint))
}

function formatCompletedPrompt(
  useColor: boolean,
  outerWidth: number,
  message: string,
  answer: string
): string {
  const innerWidth = Math.max(16, outerWidth - 6)
  const prefixPlain = `  ✓ ${message}  `
  const maxAnswerCols = Math.max(8, innerWidth - displayWidth(prefixPlain) - 2)
  const compactAnswer = truncateAnsiDisplay(answer, maxAnswerCols)
  const row = formatFramedRow(
    useColor,
    outerWidth,
    `  ${paint(useColor, ANSI.green + ANSI.bold, '✓')} ${paint(useColor, ANSI.dim, message)}  ${paint(useColor, ANSI.cyan, compactAnswer)}`
  )
  const blankRow = formatFramedRow(useColor, outerWidth)
  return `${row}\n${blankRow}\n`
}

async function readSingleLine(
  input: TerminalInputStream,
  output: TerminalOutputStream,
  prompt: string
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const wasRaw = Boolean(input.isRaw)
    const rl = createInterface({
      input,
      output,
      terminal: Boolean(input.isTTY),
    })

    let settled = false

    const restoreRawAndPause = () => {
      if (typeof input.setRawMode === 'function') {
        try {
          input.setRawMode(wasRaw)
        } catch {
          // Ignore raw mode restore errors.
        }
      }
      input.pause()
    }

    const onSigInt = () => {
      if (settled) return
      settled = true
      rl.close()
      output.write('\n')
      restoreRawAndPause()
      reject(new PromptCancelledError())
    }

    const onClose = () => {
      if (settled) return
      settled = true
      restoreRawAndPause()
      reject(new PromptCancelledError())
    }

    rl.once('SIGINT', onSigInt)
    rl.once('close', onClose)

    rl.question(prompt, (answer) => {
      if (settled) return
      settled = true
      rl.removeListener('SIGINT', onSigInt)
      rl.removeListener('close', onClose)
      rl.close()
      restoreRawAndPause()
      resolve(answer)
    })
  })
}

function shouldUseColor(output: TerminalOutputStream): boolean {
  return Boolean(output.isTTY) && !process.env.NO_COLOR
}

function paint(enabled: boolean, code: string, text: string): string {
  return enabled ? `${code}${text}${ANSI.reset}` : text
}
