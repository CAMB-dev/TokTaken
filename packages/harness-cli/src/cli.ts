import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createReporterLogger,
  DiskSpoolStore,
  FileCursorStore,
  loadReporterConfig,
  maskDeviceKey,
  resolveReporterPaths,
  TelemetryReporter,
  TokTakenIngestClient,
  updateStoredConfig,
  type HarnessRegistry,
  type ReporterPaths,
} from '@toktaken/harness-core'
import { createTerminalPromptAdapter, type PromptAdapter } from './prompts.js'
import { createDefaultHarnessRegistry } from './registry.js'
import { runSetupWizard } from './setup-wizard.js'

export interface CliRunOptions {
  argv: string[]
  registry?: HarnessRegistry
  paths?: ReporterPaths
  env?: NodeJS.ProcessEnv
  stdinText?: string
  cliEntryPath?: string
  prompts?: PromptAdapter
  fetchImpl?: typeof fetch
  stdout?: (chunk: string) => void
  stderr?: (chunk: string) => void
}

export async function runCli(options: CliRunOptions): Promise<number> {
  const env = options.env ?? process.env
  const paths = options.paths ?? resolveReporterPaths({ env })
  const registry = options.registry ?? createDefaultHarnessRegistry()
  const prompts = options.prompts ?? createTerminalPromptAdapter()
  const writeOut = options.stdout ?? ((chunk: string) => process.stdout.write(chunk))
  const writeErr = options.stderr ?? ((chunk: string) => process.stderr.write(chunk))
  const cliEntryPath = options.cliEntryPath ?? resolveDefaultCliEntryPath()

  const [command, ...rest] = options.argv

  if (!command) {
    if (prompts.isInteractive) {
      return await runSetupWizard({
        registry,
        paths,
        env,
        cliEntryPath,
        prompts,
        writeOut,
        writeErr,
        ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      })
    }
    writeOut(formatHelpText(registry))
    return 0
  }

  if (command === 'help' || command === '--help' || command === '-h') {
    writeOut(formatHelpText(registry))
    return 0
  }

  if (command === '--version' || command === '-v') {
    writeOut('0.1.0\n')
    return 0
  }

  try {
    switch (command) {
      case 'setup':
      case 'init':
      case 'configure':
      case 'login':
        return await handleSetup(
          rest,
          registry,
          paths,
          env,
          cliEntryPath,
          prompts,
          writeOut,
          writeErr,
          options.fetchImpl
        )
      case 'list':
        return handleList(registry, writeOut)
      case 'config':
        return await handleConfig(
          rest,
          registry,
          paths,
          env,
          cliEntryPath,
          prompts,
          writeOut,
          writeErr,
          options.fetchImpl
        )
      case 'install':
        return await handleInstall(
          rest,
          registry,
          paths,
          env,
          cliEntryPath,
          prompts,
          writeOut,
          writeErr,
          options.fetchImpl
        )
      case 'uninstall':
        return await handleUninstall(rest, registry, writeOut, writeErr)
      case 'status':
        return await handleStatus(rest, registry, paths, env, writeOut)
      case 'hook':
        return await handleHook(rest, registry, paths, env, cliEntryPath, options.stdinText, writeOut)
      case 'sync':
        return await handleSync(rest, registry, paths, env, writeOut, writeErr)
      case 'flush':
        return await handleFlush(rest, paths, env, writeOut)
      case 'doctor':
        return await handleDoctor(registry, paths, env, writeOut)
      default:
        writeErr(`Unknown command: "${command}"\n\n${formatHelpText(registry)}`)
        return 1
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    writeErr(`Error: ${message}\n`)
    return 1
  }
}

async function handleSetup(
  args: string[],
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  cliEntryPath: string,
  prompts: PromptAdapter,
  writeOut: (s: string) => void,
  writeErr: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const apiUrlOverride = typeof parsed.flags['api-url'] === 'string' ? parsed.flags['api-url'] : undefined
  const forceReauth = Boolean(parsed.flags.reauth)

  return runSetupWizard({
    registry,
    paths,
    env,
    cliEntryPath,
    prompts,
    writeOut,
    writeErr,
    ...(apiUrlOverride ? { apiUrlOverride } : {}),
    ...(forceReauth ? { forceReauth } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
  })
}

function handleList(registry: HarnessRegistry, writeOut: (s: string) => void): number {
  writeOut('Registered harnesses:\n')
  for (const adapter of registry.list()) {
    const aliasText =
      adapter.aliases && adapter.aliases.length > 0 ? ` [aliases: ${adapter.aliases.join(', ')}]` : ''
    writeOut(`  - ${adapter.id.padEnd(18)} ${adapter.displayName}${aliasText} — ${adapter.description}\n`)
  }
  return 0
}

async function handleConfig(
  args: string[],
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  cliEntryPath: string,
  prompts: PromptAdapter,
  writeOut: (s: string) => void,
  writeErr: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const [sub, ...rest] = args

  if (!sub && prompts.isInteractive) {
    return runSetupWizard({
      registry,
      paths,
      env,
      cliEntryPath,
      prompts,
      writeOut,
      writeErr,
      ...(fetchImpl ? { fetchImpl } : {}),
    })
  }

  if (!sub || sub === 'show') {
    const config = await loadReporterConfig({ paths, env })
    writeOut(`Config file : ${paths.configFile}\n`)
    writeOut(`API URL     : ${config.apiUrl} (${config.sources.apiUrl})\n`)
    writeOut(`Device Key  : ${maskDeviceKey(config.deviceKey)} (${config.sources.deviceKey})\n`)
    writeOut(`Disabled    : ${config.disabled}\n`)
    writeOut(`Debug       : ${config.debug}\n`)
    writeOut(`Timeout     : ${config.timeoutMs}ms\n`)
    return 0
  }

  if (sub === 'path') {
    writeOut(`${paths.configFile}\n`)
    return 0
  }

  if (sub === 'set') {
    const parsed = parseSimpleFlags(rest)
    const patch: Parameters<typeof updateStoredConfig>[0] = {}
    let changed = false

    if (typeof parsed.flags['api-url'] === 'string') {
      patch.apiUrl = parsed.flags['api-url']
      changed = true
    }
    if (typeof parsed.flags['device-key'] === 'string') {
      patch.deviceKey = parsed.flags['device-key']
      changed = true
    }
    if (typeof parsed.flags.disabled === 'string') {
      patch.disabled = parsed.flags.disabled === 'true' || parsed.flags.disabled === '1'
      changed = true
    }
    if (typeof parsed.flags.debug === 'string') {
      patch.debug = parsed.flags.debug === 'true' || parsed.flags.debug === '1'
      changed = true
    }
    if (typeof parsed.flags['timeout-ms'] === 'string') {
      const ms = Number(parsed.flags['timeout-ms'])
      if (!Number.isFinite(ms) || ms < 250) {
        writeErr('Error: --timeout-ms must be a number >= 250.\n')
        return 1
      }
      patch.timeoutMs = ms
      changed = true
    }

    if (!changed) {
      writeErr(
        'Usage: toktaken config set [--api-url <url>] [--device-key <key>] [--disabled true|false] [--debug true|false] [--timeout-ms <ms>]\n'
      )
      return 1
    }

    await updateStoredConfig(patch, paths)
    const next = await loadReporterConfig({ paths, env })
    writeOut(`Updated ${paths.configFile}\n`)
    writeOut(`  apiUrl    = ${next.apiUrl} (${next.sources.apiUrl})\n`)
    writeOut(`  deviceKey = ${maskDeviceKey(next.deviceKey)} (${next.sources.deviceKey})\n`)
    return 0
  }

  writeErr(`Unknown config subcommand: "${sub}". Use "show", "set", or "path".\n`)
  return 1
}

async function handleInstall(
  args: string[],
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  cliEntryPath: string,
  prompts: PromptAdapter,
  writeOut: (s: string) => void,
  writeErr: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const target = parsed.positionals[0]
  if (!target) {
    if (prompts.isInteractive) {
      const apiUrlOverride =
        typeof parsed.flags['api-url'] === 'string' ? parsed.flags['api-url'] : undefined
      return runSetupWizard({
        registry,
        paths,
        env,
        cliEntryPath,
        prompts,
        writeOut,
        writeErr,
        ...(apiUrlOverride ? { apiUrlOverride } : {}),
        ...(fetchImpl ? { fetchImpl } : {}),
      })
    }
    const names = registry.list().map((item) => item.id).join(' | ')
    writeErr(`Usage: toktaken install <${names} | all> [--dir <pluginsDir>]\n`)
    return 1
  }

  const adapters = target === 'all' ? registry.list() : [registry.require(target)]
  const targetDir = typeof parsed.flags.dir === 'string' ? parsed.flags.dir : undefined

  for (const adapter of adapters) {
    const result = await adapter.install({
      nodePath: process.execPath,
      cliEntryPath,
      ...(targetDir ? { targetDir } : {}),
    })
    writeOut(`[${result.harness}] Installed at ${result.targetPath}\n`)
    for (const detail of result.details) {
      writeOut(`  • ${detail}\n`)
    }
    for (const warning of result.warnings ?? []) {
      writeOut(`  ! ${warning}\n`)
    }
  }
  return 0
}

async function handleUninstall(
  args: string[],
  registry: HarnessRegistry,
  writeOut: (s: string) => void,
  writeErr: (s: string) => void
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const target = parsed.positionals[0]
  if (!target) {
    const names = registry.list().map((item) => item.id).join(' | ')
    writeErr(`Usage: toktaken uninstall <${names} | all> [--dir <pluginsDir>]\n`)
    return 1
  }

  const adapters = target === 'all' ? registry.list() : [registry.require(target)]
  const targetDir = typeof parsed.flags.dir === 'string' ? parsed.flags.dir : undefined

  for (const adapter of adapters) {
    const result = await adapter.uninstall(targetDir ? { targetDir } : undefined)
    writeOut(
      `[${result.harness}] ${result.removed ? 'Removed' : 'Not installed'}: ${result.targetPath}\n`
    )
  }
  return 0
}

async function handleStatus(
  args: string[],
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  writeOut: (s: string) => void
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const asJson = Boolean(parsed.flags.json)

  const config = await loadReporterConfig({ paths, env })
  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })
  const client = new TokTakenIngestClient({
    apiUrl: config.apiUrl,
    deviceKey: config.deviceKey,
    timeoutMs: Math.min(config.timeoutMs, 3_000),
  })

  const [health, pendingSpool, harnesses] = await Promise.all([
    client.checkHealth(),
    spool.count(),
    Promise.all(registry.list().map((adapter) => adapter.getStatus())),
  ])

  if (asJson) {
    writeOut(
      `${JSON.stringify(
        {
          config: {
            apiUrl: config.apiUrl,
            deviceKey: maskDeviceKey(config.deviceKey),
            hasDeviceKey: Boolean(config.deviceKey),
            disabled: config.disabled,
            sources: config.sources,
          },
          health,
          spool: { pending: pendingSpool },
          harnesses,
        },
        null,
        2
      )}\n`
    )
    return 0
  }

  writeOut('TokTaken Harness Reporter\n')
  writeOut(`  API URL   : ${config.apiUrl} (${health.ok ? 'reachable' : `unreachable: ${health.error ?? 'error'}`})\n`)
  writeOut(`  DeviceKey : ${maskDeviceKey(config.deviceKey)} (${config.sources.deviceKey})\n`)
  writeOut(`  Spool     : ${pendingSpool} pending turn(s)\n`)
  writeOut('\nHarnesses:\n')
  for (const item of harnesses) {
    const badge = item.installed ? 'installed' : item.detected ? 'detected' : 'not found'
    writeOut(`  - ${item.harness.padEnd(18)} [${badge}] ${item.details.join(' | ')}\n`)
  }
  return 0
}

async function handleHook(
  args: string[],
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  cliEntryPath: string,
  stdinOverride: string | undefined,
  writeOut: (s: string) => void
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const harnessId = parsed.positionals[0]
  const event = parsed.positionals[1] ?? 'Stop'
  const syncMode = Boolean(parsed.flags.sync)

  const config = await loadReporterConfig({ paths, env })
  const logger = createReporterLogger({ logFile: paths.logFile, debug: config.debug })
  let stdoutPayload: Record<string, unknown> = {}

  try {
    if (!harnessId) {
      logger.warn('Hook invoked without harness ID')
      writeOut(`${JSON.stringify(stdoutPayload)}\n`)
      return 0
    }

    const adapter = registry.get(harnessId)
    if (!adapter) {
      logger.warn('Hook invoked for unknown harness', { harnessId, event })
      writeOut(`${JSON.stringify(stdoutPayload)}\n`)
      return 0
    }
    if (adapter.defaultHookStdout) {
      stdoutPayload = adapter.defaultHookStdout
    }

    const rawStdin = stdinOverride ?? (await readAllStdin())
    const cursorStore = new FileCursorStore(paths.cursorDir)
    const hookOutput = await adapter.handleHook({
      event,
      rawStdin,
      cliCommand: { nodePath: process.execPath, cliEntryPath },
      config,
      cursorStore,
      logger,
      now: new Date(),
    })

    stdoutPayload = hookOutput.stdoutJson

    if (!config.disabled && hookOutput.turns.length > 0) {
      const spool = new DiskSpoolStore({
        spoolDir: paths.spoolDir,
        deadLetterDir: paths.deadLetterDir,
      })
      const reporter = new TelemetryReporter({ config, spool, logger })
      const queued = await reporter.enqueueTurns(hookOutput.turns)
      if (hookOutput.cursorUpdates && hookOutput.cursorUpdates.length > 0) {
        await cursorStore.setSessions(adapter.id, hookOutput.cursorUpdates)
      }

      if (queued > 0) {
        logger.info('Enqueued telemetry turns from lifecycle hook', {
          harness: adapter.id,
          event,
          queued,
        })
        if (syncMode) {
          await reporter.flush()
        } else {
          reporter.spawnDetachedFlush(process.execPath, cliEntryPath)
        }
      }
    }
  } catch (error) {
    // Hooks MUST fail open and never break the host coding agent.
    logger.error('Unhandled error in hook execution (failed open)', {
      harnessId,
      event,
      error: error instanceof Error ? error.message : String(error),
    })
  }

  writeOut(`${JSON.stringify(stdoutPayload)}\n`)
  return 0
}

async function handleSync(
  args: string[],
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  writeOut: (s: string) => void,
  writeErr: (s: string) => void
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const target = parsed.positionals[0]
  if (!target) {
    writeErr(
      'Usage: toktaken sync <harness> [--since 24h|7d|<iso>] [--session <id>] [--data-dir <path>] [--include-reported] [--dry-run]\n'
    )
    return 1
  }

  const adapter = registry.require(target)
  if (!adapter.collectTurns) {
    writeErr(`Harness "${adapter.id}" does not support offline sync.\n`)
    return 1
  }

  const config = await loadReporterConfig({ paths, env })
  const logger = createReporterLogger({ logFile: paths.logFile, debug: config.debug })
  const cursorStore = new FileCursorStore(paths.cursorDir)

  const sinceRaw = typeof parsed.flags.since === 'string' ? parsed.flags.since : undefined
  const since = sinceRaw ? parseSinceOption(sinceRaw) : undefined
  if (sinceRaw && !since) {
    writeErr(`Invalid --since value "${sinceRaw}". Use e.g. 24h, 7d, or ISO timestamp.\n`)
    return 1
  }

  const sessionId = typeof parsed.flags.session === 'string' ? parsed.flags.session : undefined
  const dataDir = typeof parsed.flags['data-dir'] === 'string' ? parsed.flags['data-dir'] : undefined
  const includeReported = Boolean(parsed.flags['include-reported'])
  const dryRun = Boolean(parsed.flags['dry-run'])

  const collected = await adapter.collectTurns(
    {
      ...(since ? { since } : {}),
      ...(sessionId ? { sessionId } : {}),
      ...(dataDir ? { dataDir } : {}),
      includeReported,
    },
    { cursorStore, logger }
  )

  const totalRequests = collected.turns.reduce((sum, turn) => sum + turn.requests.length, 0)
  writeOut(
    `[${adapter.id}] Scanned ${collected.scannedSessions} session(s): found ${collected.turns.length} turn(s), ${totalRequests} request(s).\n`
  )

  if (dryRun) {
    for (const turn of collected.turns.slice(0, 10)) {
      const tokens = turn.requests.reduce(
        (sum, req) =>
          sum +
          req.usage.inputTokens +
          (req.usage.cacheReadTokens ?? 0) +
          (req.usage.cacheWriteTokens ?? 0) +
          req.usage.outputTokens,
        0
      )
      writeOut(
        `  • ${turn.turnId}  ${turn.endedAt}  project=${turn.projectKey ?? '-'}  reqs=${turn.requests.length}  tokens=${tokens}\n`
      )
    }
    if (collected.turns.length > 10) {
      writeOut(`  ... and ${collected.turns.length - 10} more turn(s)\n`)
    }
    return 0
  }

  if (collected.turns.length === 0) {
    return 0
  }

  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })
  const reporter = new TelemetryReporter({ config, spool, logger })
  await reporter.enqueueTurns(collected.turns)
  await cursorStore.setSessions(adapter.id, collected.cursorUpdates)

  const summary = await reporter.flush()
  writeOut(
    `Flush result: sent=${summary.sent}, duplicates=${summary.duplicates}, deferred=${summary.deferred}, dropped=${summary.dropped}, remaining=${summary.remaining}\n`
  )
  return summary.deferred > 0 && summary.sent === 0 && summary.duplicates === 0 ? 1 : 0
}

async function handleFlush(
  args: string[],
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  writeOut: (s: string) => void
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const quiet = Boolean(parsed.flags.quiet)
  const maxItems =
    typeof parsed.flags.max === 'string' && Number.isFinite(Number(parsed.flags.max))
      ? Math.max(1, Math.round(Number(parsed.flags.max)))
      : undefined

  const config = await loadReporterConfig({ paths, env })
  const logger = createReporterLogger({ logFile: paths.logFile, debug: config.debug })
  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })
  const reporter = new TelemetryReporter({ config, spool, logger })
  const summary = await reporter.flush(maxItems ? { maxItems } : {})

  if (!quiet) {
    writeOut(
      `Flushed spool: sent=${summary.sent}, duplicates=${summary.duplicates}, deferred=${summary.deferred}, dropped=${summary.dropped}, remaining=${summary.remaining}\n`
    )
  }
  return 0
}

async function handleDoctor(
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  writeOut: (s: string) => void
): Promise<number> {
  const config = await loadReporterConfig({ paths, env })
  const client = new TokTakenIngestClient({
    apiUrl: config.apiUrl,
    deviceKey: config.deviceKey,
    timeoutMs: Math.min(config.timeoutMs, 3_000),
  })
  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })

  const [health, pendingSpool, deadLetters, statuses] = await Promise.all([
    client.checkHealth(),
    spool.count(),
    countFiles(paths.deadLetterDir),
    Promise.all(registry.list().map((adapter) => adapter.getStatus())),
  ])

  writeOut('=== TokTaken Reporter Doctor ===\n')
  writeOut(`Config file   : ${paths.configFile}${existsSync(paths.configFile) ? '' : ' (not created yet)'}\n`)
  writeOut(`State dir     : ${paths.stateDir}\n`)
  writeOut(`API endpoint  : ${config.apiUrl} -> ${health.ok ? `OK (${health.service ?? 'api'}, driver=${health.telemetryDriver ?? 'unknown'})` : `FAIL (${health.error ?? 'unreachable'})`}\n`)
  writeOut(`Device key    : ${config.deviceKey ? `${maskDeviceKey(config.deviceKey)} (${config.sources.deviceKey})` : 'MISSING — run `toktaken config set --device-key <key>` or export TOKTAKEN_DEVICE_KEY'}\n`)
  writeOut(`Spool queue   : ${pendingSpool} pending, ${deadLetters} dead-letter\n`)
  writeOut('\nHarnesses:\n')
  for (const status of statuses) {
    writeOut(`  [${status.installed ? 'OK' : status.detected ? 'UNINSTALLED' : 'ABSENT'}] ${status.harness} (${status.displayName})\n`)
    for (const detail of status.details) {
      writeOut(`      ${detail}\n`)
    }
  }

  if (existsSync(paths.logFile)) {
    const logContent = await readFile(paths.logFile, 'utf8').catch(() => '')
    const tail = logContent.trim().split('\n').filter(Boolean).slice(-5)
    if (tail.length > 0) {
      writeOut('\nRecent logs:\n')
      for (const line of tail) {
        writeOut(`  ${line}\n`)
      }
    }
  }

  return 0
}

async function readAllStdin(): Promise<string> {
  if (process.stdin.isTTY) {
    return ''
  }
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function parseSimpleFlags(args: string[]): {
  positionals: string[]
  flags: Record<string, string | boolean>
} {
  const positionals: string[] = []
  const flags: Record<string, string | boolean> = {}

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i]
    if (!token) continue
    if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=')
      if (eqIdx > 2) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1)
      } else {
        const key = token.slice(2)
        const next = args[i + 1]
        if (next && !next.startsWith('--')) {
          flags[key] = next
          i += 1
        } else {
          flags[key] = true
        }
      }
    } else {
      positionals.push(token)
    }
  }

  return { positionals, flags }
}

function parseSinceOption(raw: string): Date | undefined {
  const rel = /^(\d+)([mhd])$/i.exec(raw.trim())
  if (rel?.[1] && rel[2]) {
    const amount = Number(rel[1])
    const unit = rel[2].toLowerCase()
    const mult = unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000
    return new Date(Date.now() - amount * mult)
  }
  const ms = Date.parse(raw)
  return Number.isNaN(ms) ? undefined : new Date(ms)
}

async function countFiles(dirPath: string): Promise<number> {
  try {
    const entries = await readdir(dirPath)
    return entries.filter((name) => name.endsWith('.json')).length
  } catch {
    return 0
  }
}

function resolveDefaultCliEntryPath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url))
  return path.join(here, 'bin.js')
}

function formatHelpText(registry: HarnessRegistry): string {
  const harnessList = registry
    .list()
    .map((item) => `  ${item.id.padEnd(18)} ${item.description}`)
    .join('\n')

  return `TokTaken Harness Telemetry Reporter

Usage:
  toktaken <command> [options]

Commands:
  (no args) / setup           Interactive OAuth-like device authorization & Harness multi-select setup
  config                      Interactive setup (or: config show | set | path)
  config show                 Show active API URL, masked device key, and config path
  config set [options]        Save --api-url, --device-key, --disabled, --debug, --timeout-ms
  install [harness|all]       Interactive setup when no harness given, or install a specific harness
  uninstall <harness|all>     Uninstall telemetry hook/plugin for a harness
  status [--json]             Check config, API reachability, spool queue, and harness status
  sync <harness> [options]    Scan & report missed/historical local turns (--dry-run, --since 24h)
  flush [--quiet]             Upload pending spooled turns to TokTaken API
  hook <harness> <event>      Internal entrypoint invoked by harness lifecycle hooks
  doctor                      Run full local diagnostics
  list                        List all registered harness adapters

Available Harnesses:
${harnessList}
`
}
