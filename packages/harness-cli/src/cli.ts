import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createReporterLogger,
  DiskSpoolStore,
  FileCursorStore,
  FileRealtimeCursorStore,
  loadReporterConfig,
  maskDeviceKey,
  normalizeUpstreamName,
  RelayClient,
  RelayServer,
  removeUpstreamConfig,
  resolveReporterPaths,
  TelemetryReporter,
  TokTakenIngestClient,
  updateStoredConfig,
  updateUpstreamConfig,
  upsertUpstreamConfig,
  type FlushSummary,
  type HarnessRegistry,
  type RelayPingResponse,
  type ReporterPaths,
} from '@toktaken/harness-core'
import { createTerminalPromptAdapter, type PromptAdapter } from './prompts.js'
import { createDefaultHarnessRegistry } from './registry.js'
import { runSetupWizard, runUpstreamAuthorizationWizard } from './setup-wizard.js'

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
    writeOut('0.2.0\n')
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
      case 'upstream':
      case 'upstreams':
        return await handleUpstream(
          rest,
          paths,
          env,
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
        return await handleStatus(rest, registry, paths, env, writeOut, options.fetchImpl)
      case 'hook':
        return await handleHook(
          rest,
          registry,
          paths,
          env,
          cliEntryPath,
          options.stdinText,
          writeOut,
          options.fetchImpl
        )
      case 'sync':
        return await handleSync(
          rest,
          registry,
          paths,
          env,
          writeOut,
          writeErr,
          options.fetchImpl
        )
      case 'flush':
        return await handleFlush(rest, paths, env, writeOut, options.fetchImpl)
      case 'relay':
        return await handleRelay(rest, paths, env, writeOut, writeErr, options.fetchImpl)
      case 'doctor':
        return await handleDoctor(registry, paths, env, writeOut, options.fetchImpl)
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
    if (config.upstreams.length > 1) {
      writeOut(`Upstreams   : ${config.upstreams.length} configured (${config.sources.upstreams})\n`)
      for (const upstream of config.upstreams) {
        const badge = upstream.enabled ? 'enabled' : 'disabled'
        const primary = upstream.primary ? ', primary' : ''
        writeOut(
          `  - ${upstream.name.padEnd(14)} [${badge}${primary}] ${upstream.apiUrl}  key=${maskDeviceKey(upstream.deviceKey)}\n`
        )
      }
    }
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

async function handleUpstream(
  args: string[],
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  prompts: PromptAdapter,
  writeOut: (s: string) => void,
  writeErr: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const [sub, ...rest] = args

  if (!sub || sub === 'list' || sub === 'ls') {
    const parsed = parseSimpleFlags(rest)
    const asJson = Boolean(parsed.flags.json)
    const config = await loadReporterConfig({ paths, env })

    if (asJson) {
      writeOut(
        `${JSON.stringify(
          {
            source: config.sources.upstreams,
            upstreams: config.upstreams.map((u) => ({
              name: u.name,
              apiUrl: u.apiUrl,
              deviceKey: maskDeviceKey(u.deviceKey),
              hasDeviceKey: Boolean(u.deviceKey),
              enabled: u.enabled,
              primary: Boolean(u.primary),
              timeoutMs: u.timeoutMs,
              source: u.source,
            })),
          },
          null,
          2
        )}\n`
      )
      return 0
    }

    writeOut(`Configured upstreams (${config.upstreams.length}, source=${config.sources.upstreams}):\n`)
    for (const upstream of config.upstreams) {
      const badge = upstream.enabled ? 'enabled' : 'disabled'
      const primaryTag = upstream.primary ? ', primary' : ''
      writeOut(
        `  - ${upstream.name.padEnd(14)} [${badge}${primaryTag}] ${upstream.apiUrl}  key=${maskDeviceKey(upstream.deviceKey)}  timeout=${upstream.timeoutMs}ms\n`
      )
    }
    return 0
  }

  if (sub === 'add') {
    const parsed = parseSimpleFlags(rest)
    let rawName = parsed.positionals[0]
    const apiUrl = typeof parsed.flags['api-url'] === 'string' ? parsed.flags['api-url'] : undefined
    const deviceKey =
      typeof parsed.flags['device-key'] === 'string' ? parsed.flags['device-key'] : undefined
    const disabled = Boolean(parsed.flags.disabled)
    let timeoutMs: number | undefined
    if (typeof parsed.flags['timeout-ms'] === 'string') {
      const ms = Number(parsed.flags['timeout-ms'])
      if (!Number.isFinite(ms) || ms < 250) {
        writeErr('Error: --timeout-ms must be a number >= 250.\n')
        return 1
      }
      timeoutMs = ms
    }

    if (!deviceKey && prompts.isInteractive) {
      if (!rawName) {
        rawName = await prompts.text({
          message: '请输入新上游名称（例如 staging、prod、test）',
          placeholder: 'staging',
          validate: (value) =>
            normalizeUpstreamName(value)
              ? null
              : '名称仅支持 1-48 位小写字母、数字、"."、"_" 或 "-"',
        })
      }
      const normalizedName = normalizeUpstreamName(rawName)
      if (!normalizedName) {
        writeErr(`Error: Invalid upstream name "${rawName}".\n`)
        return 1
      }

      return runUpstreamAuthorizationWizard({
        name: normalizedName,
        ...(apiUrl ? { defaultApiUrl: apiUrl, skipApiUrlPrompt: true } : {}),
        enabled: !disabled,
        ...(timeoutMs !== undefined ? { timeoutMs } : {}),
        paths,
        env,
        prompts,
        writeOut,
        writeErr,
        ...(fetchImpl ? { fetchImpl } : {}),
      })
    }

    if (!rawName || !apiUrl || !deviceKey) {
      writeErr(
        'Usage: toktaken upstream add <name> --api-url <url> --device-key <key> [--timeout-ms <ms>] [--disabled]\n' +
          '       (Omit --device-key in an interactive terminal to authorize via browser)\n'
      )
      return 1
    }

    const result = await upsertUpstreamConfig(
      {
        name: rawName,
        apiUrl,
        deviceKey,
        enabled: !disabled,
        ...(timeoutMs !== undefined ? { timeoutMs } : {}),
      },
      paths
    )

    writeOut(
      `${result.created ? 'Added' : 'Updated'} upstream "${result.upstream.name}" in ${paths.configFile}\n`
    )
    writeOut(`  apiUrl    = ${result.upstream.apiUrl}\n`)
    writeOut(`  deviceKey = ${maskDeviceKey(result.upstream.deviceKey)}\n`)
    writeOut(`  enabled   = ${result.upstream.enabled !== false}\n`)
    return 0
  }

  if (sub === 'set') {
    const parsed = parseSimpleFlags(rest)
    const rawName = parsed.positionals[0]
    if (!rawName) {
      writeErr(
        'Usage: toktaken upstream set <name> [--api-url <url>] [--device-key <key>] [--enabled true|false] [--timeout-ms <ms>]\n'
      )
      return 1
    }

    const patch: Parameters<typeof updateUpstreamConfig>[1] = {}
    let changed = false

    if (typeof parsed.flags['api-url'] === 'string') {
      patch.apiUrl = parsed.flags['api-url']
      changed = true
    }
    if (typeof parsed.flags['device-key'] === 'string') {
      patch.deviceKey = parsed.flags['device-key']
      changed = true
    }
    if (typeof parsed.flags.enabled === 'string') {
      patch.enabled = parsed.flags.enabled === 'true' || parsed.flags.enabled === '1'
      changed = true
    }
    if (typeof parsed.flags.disabled === 'string') {
      patch.enabled = !(parsed.flags.disabled === 'true' || parsed.flags.disabled === '1')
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
        'Usage: toktaken upstream set <name> [--api-url <url>] [--device-key <key>] [--enabled true|false] [--timeout-ms <ms>]\n'
      )
      return 1
    }

    const { upstream } = await updateUpstreamConfig(rawName, patch, paths)
    writeOut(`Updated upstream "${upstream.name}" in ${paths.configFile}\n`)
    writeOut(`  apiUrl    = ${upstream.apiUrl}\n`)
    writeOut(`  deviceKey = ${maskDeviceKey(upstream.deviceKey)}\n`)
    writeOut(`  enabled   = ${upstream.enabled !== false}\n`)
    return 0
  }

  if (sub === 'enable' || sub === 'disable') {
    const parsed = parseSimpleFlags(rest)
    const rawName = parsed.positionals[0]
    if (!rawName) {
      writeErr(`Usage: toktaken upstream ${sub} <name>\n`)
      return 1
    }
    const enabled = sub === 'enable'
    const { upstream } = await updateUpstreamConfig(rawName, { enabled }, paths)
    writeOut(`Upstream "${upstream.name}" is now ${enabled ? 'enabled' : 'disabled'}.\n`)
    return 0
  }

  if (sub === 'remove' || sub === 'rm' || sub === 'delete') {
    const parsed = parseSimpleFlags(rest)
    const rawName = parsed.positionals[0]
    if (!rawName) {
      writeErr('Usage: toktaken upstream remove <name>\n')
      return 1
    }
    const result = await removeUpstreamConfig(rawName, paths)
    if (!result.removed) {
      writeErr(`Upstream "${rawName}" not found.\n`)
      return 1
    }
    writeOut(`Removed upstream "${rawName}" from ${paths.configFile}\n`)
    return 0
  }

  writeErr(
    `Unknown upstream subcommand: "${sub}". Use "list", "add", "set", "enable", "disable", or "remove".\n`
  )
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
  writeOut: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const asJson = Boolean(parsed.flags.json)

  const config = await loadReporterConfig({ paths, env })
  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })

  const upstreamNames = config.upstreams.map((u) => u.name)
  const relayClient = new RelayClient({ socketPath: paths.relaySocketPath })

  const [upstreamHealths, pendingSpool, pendingByUpstream, harnesses, relayPing] = await Promise.all([
    Promise.all(
      config.upstreams.map(async (upstream) => {
        const client = new TokTakenIngestClient({
          apiUrl: upstream.apiUrl,
          deviceKey: upstream.deviceKey,
          timeoutMs: Math.min(upstream.timeoutMs, 3_000),
          ...(fetchImpl ? { fetchImpl } : {}),
        })
        const health = await client.checkHealth()
        return { upstream, health }
      })
    ),
    spool.count(),
    spool.countPendingByUpstream(upstreamNames),
    Promise.all(registry.list().map((adapter) => adapter.getStatus())),
    relayClient.ping(),
  ])

  const primaryEntry =
    upstreamHealths.find((item) => item.upstream.primary) ?? upstreamHealths[0]
  const health = primaryEntry?.health ?? { ok: false, error: 'No upstream configured' }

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
          relay: relayPing
            ? {
                running: true,
                pid: relayPing.pid,
                startedAt: relayPing.startedAt,
                socketPath: paths.relaySocketPath,
                upstreams: relayPing.upstreams,
                pendingRealtimeCount: relayPing.pendingRealtimeCount,
              }
            : {
                running: false,
                socketPath: paths.relaySocketPath,
              },
          upstreams: upstreamHealths.map(({ upstream, health: h }) => ({
            name: upstream.name,
            apiUrl: upstream.apiUrl,
            deviceKey: maskDeviceKey(upstream.deviceKey),
            hasDeviceKey: Boolean(upstream.deviceKey),
            enabled: upstream.enabled,
            primary: Boolean(upstream.primary),
            source: upstream.source,
            timeoutMs: upstream.timeoutMs,
            health: h,
            pendingSpool: pendingByUpstream[upstream.name] ?? 0,
          })),
          spool: {
            pending: pendingSpool,
            byUpstream: pendingByUpstream,
          },
          harnesses,
        },
        null,
        2
      )}\n`
    )
    return 0
  }

  const relaySummaryText = formatRelayStatusBadge(relayPing)

  writeOut('TokTaken Harness Reporter\n')
  if (upstreamHealths.length <= 1) {
    writeOut(
      `  API URL   : ${config.apiUrl} (${health.ok ? 'reachable' : `unreachable: ${health.error ?? 'error'}`})\n`
    )
    writeOut(`  DeviceKey : ${maskDeviceKey(config.deviceKey)} (${config.sources.deviceKey})\n`)
    writeOut(`  Spool     : ${pendingSpool} pending turn(s)\n`)
    writeOut(`  Relay     : ${relaySummaryText}\n`)
  } else {
    const enabledCount = config.upstreams.filter((u) => u.enabled).length
    writeOut(`  Spool     : ${pendingSpool} pending turn(s)\n`)
    writeOut(`  Relay     : ${relaySummaryText}\n`)
    writeOut(`\nUpstreams (${enabledCount}/${config.upstreams.length} enabled):\n`)
    for (const { upstream, health: h } of upstreamHealths) {
      const stateBadge = upstream.enabled ? 'enabled' : 'disabled'
      const healthBadge = h.ok ? 'reachable' : `unreachable: ${h.error ?? 'error'}`
      const pending = pendingByUpstream[upstream.name] ?? 0
      writeOut(
        `  - ${upstream.name.padEnd(14)} [${stateBadge}] ${upstream.apiUrl} (${healthBadge}) | key=${maskDeviceKey(upstream.deviceKey)} | pending=${pending}\n`
      )
    }
  }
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
  writeOut: (s: string) => void,
  fetchImpl?: typeof fetch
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
    const realtimeCursorStore = new FileRealtimeCursorStore(paths.realtimeCursorDir)
    const hookOutput = await adapter.handleHook({
      event,
      rawStdin,
      cliCommand: { nodePath: process.execPath, cliEntryPath },
      config,
      cursorStore,
      realtimeCursorStore,
      logger,
      now: new Date(),
    })

    stdoutPayload = hookOutput.stdoutJson

    if (!config.disabled) {
      const relayClient = new RelayClient({
        socketPath: paths.relaySocketPath,
        logger,
      })
      const spawnSpec = !fetchImpl
        ? { nodePath: process.execPath, cliEntryPath, env }
        : undefined

      if (hookOutput.realtime && hookOutput.realtime.length > 0) {
        await relayClient.sendRealtime(hookOutput.realtime, spawnSpec)
      }
      if (
        hookOutput.realtimeCursorUpdates &&
        hookOutput.realtimeCursorUpdates.length > 0
      ) {
        await realtimeCursorStore.setMany(adapter.id, hookOutput.realtimeCursorUpdates)
      }

      if (hookOutput.turns.length > 0) {
        const spool = new DiskSpoolStore({
          spoolDir: paths.spoolDir,
          deadLetterDir: paths.deadLetterDir,
        })
        const reporter = new TelemetryReporter({
          config,
          spool,
          logger,
          ...(fetchImpl ? { fetchImpl } : {}),
        })
        const queued = await reporter.enqueueTurns(hookOutput.turns)
        if (hookOutput.cursorUpdates && hookOutput.cursorUpdates.length > 0) {
          await cursorStore.setSessions(adapter.id, hookOutput.cursorUpdates)
        }

        if (queued > 0) {
          logger.info('Enqueued telemetry turns from lifecycle hook', {
            harness: adapter.id,
            event,
            queued,
            upstreams: reporter.getEnabledUpstreams().map((u) => u.name),
          })
          await relayClient.requestFlush(
            {
              wait: syncMode,
              fallback: {
                reporter,
                nodePath: process.execPath,
                cliEntryPath,
              },
            },
            spawnSpec
          )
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
  writeErr: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const target = parsed.positionals[0]
  if (!target) {
    writeErr(
      'Usage: toktaken sync <harness> [--since 24h|7d|<iso>] [--session <id>] [--data-dir <path>] [--upstream <name>] [--include-reported] [--dry-run]\n'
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
  const upstreamRaw = typeof parsed.flags.upstream === 'string' ? parsed.flags.upstream : undefined
  const targetUpstreams = upstreamRaw
    ? upstreamRaw
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
    : undefined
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
  const reporter = new TelemetryReporter({
    config,
    spool,
    logger,
    ...(fetchImpl ? { fetchImpl } : {}),
  })
  await reporter.enqueueTurns(
    collected.turns,
    targetUpstreams ? { targetUpstreams } : {}
  )

  // Only advance shared harness cursors when syncing all enabled upstreams, so
  // selective `--upstream staging` backfills don't skip turns for sibling upstreams.
  if (!targetUpstreams) {
    await cursorStore.setSessions(adapter.id, collected.cursorUpdates)
  }

  const summary =
    targetUpstreams && targetUpstreams.length === 1
      ? await reporter.flush({ upstream: targetUpstreams[0]! })
      : await reporter.flush()

  writeOut(formatFlushSummary('Flush result', summary))
  return summary.deferred > 0 && summary.sent === 0 && summary.duplicates === 0 ? 1 : 0
}

async function handleFlush(
  args: string[],
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  writeOut: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const quiet = Boolean(parsed.flags.quiet)
  const upstream = typeof parsed.flags.upstream === 'string' ? parsed.flags.upstream : undefined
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
  const reporter = new TelemetryReporter({
    config,
    spool,
    logger,
    ...(fetchImpl ? { fetchImpl } : {}),
  })
  const relayClient = new RelayClient({
    socketPath: paths.relaySocketPath,
    logger,
  })
  const flushResult = await relayClient.requestFlush({
    wait: true,
    ...(maxItems ? { maxItems } : {}),
    ...(upstream ? { upstream } : {}),
    fallback: { reporter },
  })
  const summary =
    flushResult.summary ??
    (await reporter.flush({
      ...(maxItems ? { maxItems } : {}),
      ...(upstream ? { upstream } : {}),
    }))

  if (!quiet) {
    writeOut(formatFlushSummary('Flushed spool', summary))
  }
  return 0
}

async function handleRelay(
  args: string[],
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  writeOut: (s: string) => void,
  writeErr: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const parsed = parseSimpleFlags(args)
  const sub = parsed.positionals[0] ?? 'status'
  const quiet = Boolean(parsed.flags.quiet)
  const asJson = Boolean(parsed.flags.json)

  if (sub === 'serve') {
    const server = new RelayServer({
      paths,
      env,
      ...(fetchImpl ? { fetchImpl } : {}),
    })
    const started = await server.start()
    if (started.status === 'already_running') {
      if (!quiet) {
        writeOut(
          `Relay already running (pid=${started.pid ?? 'unknown'}, socket=${started.socketPath})\n`
        )
      }
      return 0
    }

    const onSignal = () => {
      void server.stop('signal')
    }
    process.on('SIGINT', onSignal)
    process.on('SIGTERM', onSignal)

    try {
      if (!quiet) {
        writeOut(`Relay listening on ${started.socketPath} (pid=${started.pid})\n`)
      }
      await server.waitUntilStopped()
    } finally {
      process.off('SIGINT', onSignal)
      process.off('SIGTERM', onSignal)
    }
    return 0
  }

  if (sub === 'status') {
    const client = new RelayClient({ socketPath: paths.relaySocketPath })
    const ping = await client.ping()
    if (asJson) {
      writeOut(
        `${JSON.stringify(
          ping
            ? {
                running: true,
                pid: ping.pid,
                startedAt: ping.startedAt,
                socketPath: paths.relaySocketPath,
                upstreams: ping.upstreams,
                pendingRealtimeCount: ping.pendingRealtimeCount,
              }
            : {
                running: false,
                socketPath: paths.relaySocketPath,
              },
          null,
          2
        )}\n`
      )
      return 0
    }

    writeOut(`Relay     : ${formatRelayStatusBadge(ping)}\n`)
    writeOut(`Socket    : ${paths.relaySocketPath}\n`)
    if (ping) {
      writeOut(`Started   : ${ping.startedAt}\n`)
      writeOut(`Queued RT : ${ping.pendingRealtimeCount} request(s)\n`)
    }
    return 0
  }

  if (sub === 'stop') {
    const client = new RelayClient({ socketPath: paths.relaySocketPath })
    const stopped = await client.stop()
    if (asJson) {
      writeOut(
        `${JSON.stringify({ stopped, socketPath: paths.relaySocketPath }, null, 2)}\n`
      )
      return 0
    }
    if (!quiet) {
      writeOut(
        stopped
          ? `Stopped relay (${paths.relaySocketPath})\n`
          : 'Relay is not running\n'
      )
    }
    return 0
  }

  writeErr(`Unknown relay subcommand: "${sub}". Use "status", "serve", or "stop".\n`)
  return 1
}

async function handleDoctor(
  registry: HarnessRegistry,
  paths: ReporterPaths,
  env: NodeJS.ProcessEnv,
  writeOut: (s: string) => void,
  fetchImpl?: typeof fetch
): Promise<number> {
  const config = await loadReporterConfig({ paths, env })
  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })
  const upstreamNames = config.upstreams.map((u) => u.name)
  const relayClient = new RelayClient({ socketPath: paths.relaySocketPath })

  const [upstreamHealths, pendingSpool, pendingByUpstream, deadLetters, statuses, relayPing] =
    await Promise.all([
      Promise.all(
        config.upstreams.map(async (upstream) => {
          const client = new TokTakenIngestClient({
            apiUrl: upstream.apiUrl,
            deviceKey: upstream.deviceKey,
            timeoutMs: Math.min(upstream.timeoutMs, 3_000),
            ...(fetchImpl ? { fetchImpl } : {}),
          })
          return { upstream, health: await client.checkHealth() }
        })
      ),
      spool.count(),
      spool.countPendingByUpstream(upstreamNames),
      countFiles(paths.deadLetterDir),
      Promise.all(registry.list().map((adapter) => adapter.getStatus())),
      relayClient.ping(),
    ])

  const primary = upstreamHealths.find((item) => item.upstream.primary) ?? upstreamHealths[0]
  const primaryHealth = primary?.health ?? { ok: false, error: 'unreachable' }

  writeOut('=== TokTaken Reporter Doctor ===\n')
  writeOut(
    `Config file   : ${paths.configFile}${existsSync(paths.configFile) ? '' : ' (not created yet)'}\n`
  )
  writeOut(`State dir     : ${paths.stateDir}\n`)
  if (upstreamHealths.length <= 1) {
    writeOut(
      `API endpoint  : ${config.apiUrl} -> ${primaryHealth.ok ? `OK (${primaryHealth.service ?? 'api'}, driver=${primaryHealth.telemetryDriver ?? 'unknown'})` : `FAIL (${primaryHealth.error ?? 'unreachable'})`}\n`
    )
    writeOut(
      `Device key    : ${config.deviceKey ? `${maskDeviceKey(config.deviceKey)} (${config.sources.deviceKey})` : 'MISSING — run `toktaken config set --device-key <key>` or export TOKTAKEN_DEVICE_KEY'}\n`
    )
  } else {
    writeOut(`Upstreams     : ${upstreamHealths.length} configured (${config.sources.upstreams})\n`)
    for (const { upstream, health } of upstreamHealths) {
      const stateBadge = upstream.enabled ? 'ON' : 'OFF'
      const healthText = health.ok
        ? `OK (${health.service ?? 'api'}, driver=${health.telemetryDriver ?? 'unknown'})`
        : `FAIL (${health.error ?? 'unreachable'})`
      const keyText = upstream.deviceKey ? maskDeviceKey(upstream.deviceKey) : 'MISSING'
      const pending = pendingByUpstream[upstream.name] ?? 0
      writeOut(
        `  [${stateBadge}] ${upstream.name} -> ${upstream.apiUrl} | ${healthText} | key=${keyText} | pending=${pending}\n`
      )
    }
  }
  writeOut(`Spool queue   : ${pendingSpool} pending, ${deadLetters} dead-letter\n`)
  writeOut(`Relay         : ${formatRelayStatusBadge(relayPing)} (${paths.relaySocketPath})\n`)
  writeOut('\nHarnesses:\n')
  for (const status of statuses) {
    writeOut(
      `  [${status.installed ? 'OK' : status.detected ? 'UNINSTALLED' : 'ABSENT'}] ${status.harness} (${status.displayName})\n`
    )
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

function formatRelayStatusBadge(ping: RelayPingResponse | null): string {
  if (!ping) {
    return 'stopped (on-demand)'
  }
  const enabledUpstreams = ping.upstreams.filter((u) => u.enabled).length
  return `running (pid=${ping.pid}, upstreams=${enabledUpstreams})`
}

function formatFlushSummary(prefix: string, summary: FlushSummary): string {
  const lines = [
    `${prefix}: sent=${summary.sent}, duplicates=${summary.duplicates}, deferred=${summary.deferred}, dropped=${summary.dropped}, remaining=${summary.remaining}`,
  ]
  if (summary.upstreams && summary.upstreams.length > 1) {
    for (const u of summary.upstreams) {
      lines.push(
        `  - ${u.name.padEnd(14)} sent=${u.sent}, duplicates=${u.duplicates}, deferred=${u.deferred}, dropped=${u.dropped}, remaining=${u.remaining} (${u.apiUrl})`
      )
    }
  }
  return `${lines.join('\n')}\n`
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
  config show                 Show active API URL, masked device key, upstreams, and config path
  config set [options]        Save --api-url, --device-key, --disabled, --debug, --timeout-ms
  upstream list [--json]      List all configured reporting upstreams (e.g. prod + staging)
  upstream add [name] [opts]  Add an upstream (--api-url, --device-key, or omit key for browser auth)
  upstream set <name> [opts]  Update an upstream's URL, key, enabled state, or timeout
  upstream enable <name>      Enable reporting to a named upstream
  upstream disable <name>     Pause reporting to a named upstream without deleting pending turns
  upstream remove <name>      Remove a named upstream target
  install [harness|all]       Interactive setup when no harness given, or install a specific harness
  uninstall <harness|all>     Uninstall telemetry hook/plugin for a harness
  status [--json]             Check config, all upstreams reachability, spool queue, and harness status
  sync <harness> [options]    Scan & report missed/historical local turns (--dry-run, --since 24h, --upstream <name>)
  flush [options]             Upload pending spooled turns (--quiet, --max <n>, --upstream <name>)
  relay [status|serve|stop]   Inspect or control the on-demand local multiplexed WebSocket relay (--quiet, --json)
  hook <harness> <event>      Internal entrypoint invoked by harness lifecycle hooks
  doctor                      Run full local diagnostics across all upstreams and harnesses
  list                        List all registered harness adapters

Available Harnesses:
${harnessList}
`
}
