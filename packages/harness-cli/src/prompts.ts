import { createInterface, emitKeypressEvents, type Key } from 'node:readline'
import { displayWidth, padEndDisplay } from './ui.js'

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
}

export interface TerminalPromptStreams {
  input?: TerminalInputStream
  output?: TerminalOutputStream
}

const RAIL_WIDTH = 68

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

  while (true) {
    const suffix = options.defaultValue
      ? ` ${paint(useColor, ANSI.dim, `(${options.defaultValue})`)}`
      : options.placeholder
        ? ` ${paint(useColor, ANSI.dim, `[${options.placeholder}]`)}`
        : ''
    const promptLine = `  ${paint(useColor, ANSI.dim, '├─')} ${paint(useColor, ANSI.bold, options.message)}${suffix}: `

    const answer = await readSingleLine(input, output, promptLine)
    const resolved = answer.trim() || options.defaultValue || ''

    if (options.validate) {
      const err = options.validate(resolved)
      if (err) {
        output.write(`  ${paint(useColor, ANSI.dim, '│')}  ${paint(useColor, ANSI.red, `✖ ${err}`)}\n`)
        continue
      }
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
      const yesPill = value
        ? paint(useColor, ANSI.cyan + ANSI.bold, '● 是 (Y)')
        : paint(useColor, ANSI.dim, '○ 是 (Y)')
      const noPill = !value
        ? paint(useColor, ANSI.cyan + ANSI.bold, '● 否 (N)')
        : paint(useColor, ANSI.dim, '○ 否 (N)')
      const header = formatPromptHeader(useColor, options.message)
      const choices = `  ${paint(useColor, ANSI.dim, '│')}  ${yesPill}    ${noPill}`
      const footer = `  ${paint(useColor, ANSI.dim, '╰─')} ${paint(
        useColor,
        ANSI.dim,
        '←/→ 切换 · Y/N 快捷选择 · Enter 确认 · Esc 取消'
      )}`
      output.write(`${header}\n${choices}\n${footer}\n`)
      renderedLines = 3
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
      output.write(formatCompletedPrompt(useColor, options.message, confirmed ? '是' : '否'))
      resolve(confirmed)
    }

    const onKeypress = (str: string | undefined, key: Key | undefined) => {
      if ((key?.ctrl && key.name === 'c') || key?.name === 'escape') {
        clearRendered()
        cleanup()
        output.write('\n')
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
  const hasAnyHint = options.options.some((item) => Boolean(item.hint))
  const maxLabelWidth = Math.max(...options.options.map((item) => displayWidth(item.label)))
  const labelColWidth = hasAnyHint ? Math.min(34, maxLabelWidth + 3) : maxLabelWidth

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
      const rail = `  ${paint(useColor, ANSI.dim, '│')}`
      const lines: string[] = [formatPromptHeader(useColor, options.message), rail]

      for (const [idx, item] of options.options.entries()) {
        if (item.dividerBefore && idx > 0) {
          lines.push(rail)
        }

        const isActive = idx === cursor
        // Use identical 1-cell geometric circles (`●` / `○`) without an oversized `❯` chevron
        // so active and inactive rows align to the exact pixel across CJK terminal fonts.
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

        lines.push(`${rail}  ${radio}${numCol}${styledLabel}${styledHint}`)
      }

      lines.push(rail)
      const footerHint = (
        options.hint ??
        (showNumbers
          ? '↑/↓ 选择 · 1-9 定位 · Enter 确认 · Esc 取消'
          : '↑/↓ 选择 · Enter 确认 · Esc 取消')
      ).trim()
      lines.push(`  ${paint(useColor, ANSI.dim, '╰─')} ${paint(useColor, ANSI.dim, footerHint)}`)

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
        output.write('\n')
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
        output.write(formatCompletedPrompt(useColor, options.message, selected.label))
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

  if (options.options.length === 0) {
    return []
  }

  let cursor = 0
  const selected = new Set<T>(
    options.options.filter((item) => item.checked).map((item) => item.value)
  )
  const hasAnyHint = options.options.some((item) => Boolean(item.hint))
  const maxLabelWidth = Math.max(...options.options.map((item) => displayWidth(item.label)))
  const labelColWidth = hasAnyHint ? Math.min(42, maxLabelWidth + 3) : maxLabelWidth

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
      const rail = `  ${paint(useColor, ANSI.dim, '│')}`
      const lines: string[] = [formatPromptHeader(useColor, options.message), rail]

      for (const [idx, item] of options.options.entries()) {
        const isActive = idx === cursor
        const isChecked = selected.has(item.value)
        // Pure 1-cell ASCII `>` vs `' '` ensures zero horizontal jitter across CJK fonts.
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

        lines.push(`${rail}  ${pointer} ${checkbox} ${styledLabel}${styledHint}`)
      }

      lines.push(rail)
      const footerHint = (
        options.hint ?? '↑/↓ 移动 · Space 勾选 · A 全选 · Enter 确认 · Esc 取消'
      ).trim()
      lines.push(`  ${paint(useColor, ANSI.dim, '╰─')} ${paint(useColor, ANSI.dim, footerHint)}`)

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
        output.write('\n')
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
          .map((item) => item.label)

        clearRendered()
        cleanup()
        const summaryText = summaryLabels.length > 0 ? summaryLabels.join(', ') : '未选择任何项'
        output.write(formatCompletedPrompt(useColor, options.message, summaryText))
        resolve(orderedSelection)
      }
    }

    input.on('keypress', onKeypress)
    render()
  })
}

function formatPromptHeader(useColor: boolean, message: string): string {
  const dashCount = Math.max(4, RAIL_WIDTH - 5 - displayWidth(message) - 1)
  return `  ${paint(useColor, ANSI.dim, '├─')} ${paint(useColor, ANSI.bold, message)} ${paint(
    useColor,
    ANSI.dim,
    '─'.repeat(dashCount)
  )}`
}

function formatCompletedPrompt(useColor: boolean, message: string, answer: string): string {
  return `  ${paint(useColor, ANSI.dim, '├─')} ${paint(useColor, ANSI.green, '✔')} ${paint(
    useColor,
    ANSI.bold,
    message
  )}  ${paint(useColor, ANSI.cyan, answer)}\n`
}

async function readSingleLine(
  input: TerminalInputStream,
  output: TerminalOutputStream,
  prompt: string
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const rl = createInterface({
      input,
      output,
      terminal: Boolean(input.isTTY),
    })

    let settled = false

    const onSigInt = () => {
      if (settled) return
      settled = true
      rl.close()
      output.write('\n')
      input.pause()
      reject(new PromptCancelledError())
    }

    const onClose = () => {
      if (settled) return
      settled = true
      input.pause()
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
      input.pause()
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
