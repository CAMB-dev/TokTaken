import { createInterface, emitKeypressEvents, type Key } from 'node:readline'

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
}

export interface SelectPromptOptions<T extends string = string> {
  message: string
  hint?: string
  options: SelectOption<T>[]
  defaultValue?: T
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
    const promptLine = `${paint(useColor, ANSI.cyan, '?')} ${paint(useColor, ANSI.bold, options.message)}${suffix}: `

    const answer = await readSingleLine(input, output, promptLine)
    const resolved = answer.trim() || options.defaultValue || ''

    if (options.validate) {
      const err = options.validate(resolved)
      if (err) {
        output.write(`  ${paint(useColor, ANSI.red, `✖ ${err}`)}\n`)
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
      const header = `${paint(useColor, ANSI.cyan, '?')} ${paint(useColor, ANSI.bold, options.message)}  ${yesPill}   ${noPill}`
      const help = paint(useColor, ANSI.dim, '  ←/→ 切换 · Y/N 快捷选择 · 回车 确认 · Esc 取消')
      output.write(`${header}\n${help}\n`)
      renderedLines = 2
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
        `${paint(useColor, ANSI.green, '✔')} ${paint(useColor, ANSI.bold, options.message)} ${paint(useColor, ANSI.cyan, confirmed ? '是' : '否')}\n`
      )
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
      const lines: string[] = []
      lines.push(
        `${paint(useColor, ANSI.cyan, '?')} ${paint(useColor, ANSI.bold, options.message)}`
      )
      lines.push(
        paint(useColor, ANSI.dim, options.hint ?? '  ↑/↓ 移动 · 回车 确认 · Esc 取消')
      )

      for (const [idx, item] of options.options.entries()) {
        const isActive = idx === cursor
        const pointer = isActive ? paint(useColor, ANSI.cyan + ANSI.bold, '❯') : ' '
        const radio = isActive
          ? paint(useColor, ANSI.cyan + ANSI.bold, '●')
          : paint(useColor, ANSI.dim, '○')
        const label = isActive ? paint(useColor, ANSI.bold, item.label) : item.label
        const hintText = item.hint ? ` ${paint(useColor, ANSI.dim, `· ${item.hint}`)}` : ''
        lines.push(`  ${pointer} ${radio} ${label}${hintText}`)
      }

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
        output.write(
          `${paint(useColor, ANSI.green, '✔')} ${paint(useColor, ANSI.bold, options.message)} ${paint(useColor, ANSI.cyan, selected.label)}\n`
        )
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
      const lines: string[] = []
      lines.push(
        `${paint(useColor, ANSI.cyan, '?')} ${paint(useColor, ANSI.bold, options.message)}`
      )
      lines.push(
        paint(
          useColor,
          ANSI.dim,
          options.hint ?? '  ↑/↓ 移动 · 空格 选中/取消 · A 全选/全不选 · 回车 确认'
        )
      )

      for (const [idx, item] of options.options.entries()) {
        const isActive = idx === cursor
        const isChecked = selected.has(item.value)
        const pointer = isActive ? paint(useColor, ANSI.cyan + ANSI.bold, '❯') : ' '
        const checkbox = isChecked
          ? paint(useColor, ANSI.green + ANSI.bold, '[✓]')
          : paint(useColor, ANSI.dim, '[ ]')
        const label = isActive ? paint(useColor, ANSI.bold, item.label) : item.label
        const hintText = item.hint ? ` ${paint(useColor, ANSI.dim, `· ${item.hint}`)}` : ''
        lines.push(`  ${pointer} ${checkbox} ${label}${hintText}`)
      }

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
        output.write(
          `${paint(useColor, ANSI.green, '✔')} ${paint(useColor, ANSI.bold, options.message)} ${paint(useColor, ANSI.cyan, summaryText)}\n`
        )
        resolve(orderedSelection)
      }
    }

    input.on('keypress', onKeypress)
    render()
  })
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
