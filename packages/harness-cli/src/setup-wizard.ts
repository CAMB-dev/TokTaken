import os from 'node:os'
import {
  DEFAULT_API_URL,
  DeviceAuthHttpError,
  generatePkcePair,
  inferLocalDeviceKind,
  loadReporterConfig,
  maskDeviceKey,
  normalizeApiUrl,
  TokTakenDeviceAuthClient,
  updateStoredConfig,
  upsertUpstreamConfig,
  type HarnessRegistry,
  type HarnessStatusInfo,
  type ReporterPaths,
} from '@toktaken/harness-core'
import { PromptCancelledError, type PromptAdapter } from './prompts.js'

export interface SetupWizardOptions {
  registry: HarnessRegistry
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  cliEntryPath: string
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  writeErr: (chunk: string) => void
  apiUrlOverride?: string
  forceReauth?: boolean
  fetchImpl?: typeof fetch
  hostname?: string
}

export interface UpstreamAuthFlowOptions {
  name: string
  defaultApiUrl?: string
  skipApiUrlPrompt?: boolean
  enabled?: boolean
  timeoutMs?: number
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  writeErr: (chunk: string) => void
  fetchImpl?: typeof fetch
  hostname?: string
}

const TERMINAL_EXCHANGE_ERROR_CODES: ReadonlySet<string> = new Set([
  'E_DEVICE_AUTH_SESSION_NOT_FOUND',
  'E_DEVICE_AUTH_SESSION_EXPIRED',
  'E_DEVICE_AUTH_SESSION_DENIED',
  'E_DEVICE_AUTH_SESSION_ALREADY_EXCHANGED',
  'E_DEVICE_AUTH_CODE_EXPIRED',
  'E_DEVICE_AUTH_TOO_MANY_ATTEMPTS',
])

export async function runSetupWizard(options: SetupWizardOptions): Promise<number> {
  const { registry, paths, env, cliEntryPath, prompts, writeOut, writeErr } = options

  if (!prompts.isInteractive) {
    writeErr(
      'Interactive terminal (TTY) is required for setup wizard. Use `toktaken config set` and `toktaken install <harness>` in non-interactive environments.\n'
    )
    return 1
  }

  try {
    writeOut('\nTokTaken 本机配置向导\n')

    const config = await loadReporterConfig({ paths, env })
    const hasExistingAuth = Boolean(config.deviceKey && config.apiUrl)
    let needsAuth = !hasExistingAuth || Boolean(options.forceReauth)

    if (hasExistingAuth && !options.forceReauth) {
      writeOut('\n当前已保存的连接配置：\n')
      writeOut(`  服务器地址 : ${config.apiUrl} (${config.sources.apiUrl})\n`)
      writeOut(`  设备密钥   : ${maskDeviceKey(config.deviceKey)} (${config.sources.deviceKey})\n`)
      if (config.upstreams.length > 1) {
        writeOut(`  已配置上游 : ${config.upstreams.length} 个\n`)
        for (const upstream of config.upstreams) {
          const state = upstream.enabled ? 'enabled' : 'disabled'
          writeOut(
            `    - ${upstream.name} [${state}] ${upstream.apiUrl} (${maskDeviceKey(upstream.deviceKey)})\n`
          )
        }
      }
      writeOut('\n')

      const shouldReplace = await prompts.confirm({
        message:
          config.upstreams.length > 1
            ? '已有服务器地址和设备密钥，是否需要更换主上游凭证？'
            : '已有服务器地址和设备密钥，是否需要更换？',
        defaultValue: false,
      })

      if (shouldReplace) {
        needsAuth = true
        if (config.sources.apiUrl === 'env' || config.sources.deviceKey === 'env') {
          writeOut(
            '  ! 提示：当前环境变量 TOKTAKEN_API_URL / TOKTAKEN_DEVICE_KEY 优先级高于配置文件，更换后请同步更新环境变量。\n'
          )
        }
      } else {
        writeOut('\n保留当前凭证，直接进入 Harness 配置界面。\n')
      }
    }

    if (needsAuth) {
      const authorized = await runAuthorizationFlow({
        defaultApiUrl: options.apiUrlOverride ?? config.apiUrl ?? DEFAULT_API_URL,
        skipApiUrlPrompt: Boolean(options.apiUrlOverride && normalizeApiUrl(options.apiUrlOverride)),
        paths,
        env,
        prompts,
        writeOut,
        writeErr,
        ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
        ...(options.hostname ? { hostname: options.hostname } : {}),
        onAuthorized: async ({ apiUrl, deviceKey }) => {
          await updateStoredConfig({ apiUrl, deviceKey }, paths)
        },
      })

      if (!authorized) {
        return 1
      }
    }

    await runHarnessConfigurationStep({
      registry,
      cliEntryPath,
      prompts,
      writeOut,
    })

    return 0
  } catch (error) {
    if (error instanceof PromptCancelledError) {
      writeOut('\n已取消配置。\n')
      return 130
    }
    throw error
  }
}

/**
 * Interactive PKCE device authorization flow for adding or updating a named upstream
 * (e.g. `toktaken upstream add staging`).
 */
export async function runUpstreamAuthorizationWizard(
  options: UpstreamAuthFlowOptions
): Promise<number> {
  const { name, paths, env, prompts, writeOut, writeErr } = options

  if (!prompts.isInteractive) {
    writeErr(
      'Interactive terminal (TTY) is required when --device-key is omitted. Pass --api-url and --device-key in non-interactive mode.\n'
    )
    return 1
  }

  try {
    writeOut(`\nTokTaken 上游授权配置：${name}\n`)
    const authorized = await runAuthorizationFlow({
      defaultApiUrl: options.defaultApiUrl ?? DEFAULT_API_URL,
      skipApiUrlPrompt: Boolean(options.skipApiUrlPrompt && normalizeApiUrl(options.defaultApiUrl)),
      paths,
      env,
      prompts,
      writeOut,
      writeErr,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      ...(options.hostname ? { hostname: options.hostname } : {}),
      onAuthorized: async ({ apiUrl, deviceKey }) => {
        await upsertUpstreamConfig(
          {
            name,
            apiUrl,
            deviceKey,
            ...(options.enabled !== undefined ? { enabled: options.enabled } : {}),
            ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
          },
          paths
        )
      },
    })

    if (!authorized) {
      return 1
    }

    writeOut(`  上游名称   : ${name}\n`)
    writeOut('  后续上报将自动同步推送到所有已启用的上游。运行 `toktaken status` 查看状态。\n')
    return 0
  } catch (error) {
    if (error instanceof PromptCancelledError) {
      writeOut('\n已取消配置。\n')
      return 130
    }
    throw error
  }
}

async function runAuthorizationFlow(options: {
  defaultApiUrl: string
  skipApiUrlPrompt: boolean
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  writeErr: (chunk: string) => void
  fetchImpl?: typeof fetch
  hostname?: string
  onAuthorized: (result: { apiUrl: string; deviceKey: string }) => Promise<void>
}): Promise<boolean> {
  const { paths, env, prompts, writeOut, writeErr, onAuthorized } = options
  let currentApiUrl = normalizeApiUrl(options.defaultApiUrl) ?? DEFAULT_API_URL
  let askApiUrl = !options.skipApiUrlPrompt

  while (true) {
    if (askApiUrl) {
      const inputUrl = await prompts.text({
        message: 'TokTaken 服务器地址',
        defaultValue: currentApiUrl,
        validate: (value) =>
          normalizeApiUrl(value) ? null : '请输入有效的 http:// 或 https:// 地址',
      })
      currentApiUrl = normalizeApiUrl(inputUrl) ?? currentApiUrl
    }

    const authClient = new TokTakenDeviceAuthClient({
      apiUrl: currentApiUrl,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    })

    const pkce = generatePkcePair()
    const suggestedName = (options.hostname ?? os.hostname()).trim() || 'my-device'
    const suggestedKind = inferLocalDeviceKind(process.platform, env)

    writeOut('\n正在向服务端请求授权链接…\n')

    let session: Awaited<ReturnType<TokTakenDeviceAuthClient['createSession']>>
    try {
      session = await authClient.createSession({
        suggestedName,
        suggestedKind,
        codeChallenge: pkce.codeChallenge,
        clientName: 'toktaken-cli/0.2.0',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      writeErr(`  ! 无法生成授权链接（${currentApiUrl}）：${message}\n`)
      const retry = await prompts.confirm({
        message: '是否重新输入服务器地址并重试？',
        defaultValue: true,
      })
      if (!retry) return false
      askApiUrl = true
      continue
    }

    const expiresText = formatExpiryTime(session.expiresAt)
    writeOut('\n请在浏览器中打开以下链接完成授权并创建设备：\n\n')
    writeOut(`  ${session.authorizeUrl}\n\n`)
    writeOut(`  链接有效期至：${expiresText}\n`)
    writeOut('  在网页填写设备名称并点击「授权并创建设备」后，将获得一串授权凭证。\n\n')

    let restartSession = false

    while (true) {
      const authorizationCode = (
        await prompts.text({
          message: '请粘贴网页获得的授权凭证',
          placeholder: 'tt_auth_...',
          validate: (value) => (value.trim().length > 0 ? null : '授权凭证不能为空'),
        })
      ).trim()

      try {
        const exchanged = await authClient.exchangeCode({
          sessionToken: session.sessionToken,
          authorizationCode,
          codeVerifier: pkce.codeVerifier,
        })

        await onAuthorized({
          apiUrl: currentApiUrl,
          deviceKey: exchanged.deviceKey,
        })

        writeOut(`\n✓ 设备授权成功！\n`)
        writeOut(`  设备名称   : ${exchanged.device.name}\n`)
        writeOut(`  本机密钥   : ${maskDeviceKey(exchanged.deviceKey)}\n`)
        writeOut(`  配置文件   : ${paths.configFile}\n`)
        return true
      } catch (error) {
        if (error instanceof DeviceAuthHttpError) {
          writeErr(`  ! ${formatExchangeError(error)}\n`)
          if (TERMINAL_EXCHANGE_ERROR_CODES.has(error.code)) {
            const regenerate = await prompts.confirm({
              message: '是否重新生成新的授权链接？',
              defaultValue: true,
            })
            if (!regenerate) return false
            restartSession = true
            askApiUrl = false
            break
          }
          // Non-terminal error (e.g. typo or not yet approved in browser): let user paste again.
          continue
        }
        throw error
      }
    }

    if (!restartSession) {
      return false
    }
  }
}

async function runHarnessConfigurationStep(options: {
  registry: HarnessRegistry
  cliEntryPath: string
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
}): Promise<void> {
  const { registry, cliEntryPath, prompts, writeOut } = options
  const adapters = registry.list()
  const statuses = await Promise.all(adapters.map((adapter) => adapter.getStatus()))
  const statusMap = new Map<string, HarnessStatusInfo>(
    statuses.map((status) => [status.harness, status])
  )

  const hasAnyInstalled = statuses.some((item) => item.installed)

  writeOut('\n')
  const selectedIds = await prompts.multiSelect({
    message: '请选择要配置上报插件的 Harness',
    hint: '  ↑/↓ 移动 · 空格 选中/取消 · A 全选/全不选 · 回车 确认',
    options: adapters.map((adapter) => {
      const status = statusMap.get(adapter.id)
      const installed = Boolean(status?.installed)
      const detected = Boolean(status?.detected)
      const badge = installed ? '已安装' : detected ? '已检测到' : '未检测到'
      return {
        value: adapter.id,
        label: `${adapter.displayName} (${adapter.id})`,
        hint: badge,
        checked: hasAnyInstalled ? installed : detected,
      }
    }),
  })

  const selectedSet = new Set(selectedIds)
  let installedCount = 0
  let removedCount = 0

  writeOut('\n')

  for (const adapter of adapters) {
    const wasInstalled = Boolean(statusMap.get(adapter.id)?.installed)

    if (selectedSet.has(adapter.id)) {
      const result = await adapter.install({
        nodePath: process.execPath,
        cliEntryPath,
      })
      installedCount += 1
      writeOut(`[${result.harness}] 已配置：${result.targetPath}\n`)
      for (const warning of result.warnings ?? []) {
        writeOut(`  ! ${warning}\n`)
      }
    } else if (wasInstalled) {
      const result = await adapter.uninstall()
      if (result.removed) {
        removedCount += 1
        writeOut(`[${result.harness}] 已取消配置（移除插件）：${result.targetPath}\n`)
      }
    }
  }

  if (installedCount === 0 && removedCount === 0) {
    writeOut('未选择任何 Harness，未作变更。\n')
  } else {
    writeOut(
      `\n配置完成：已启用 ${installedCount} 个 Harness${removedCount > 0 ? `，已移除 ${removedCount} 个` : ''}。\n`
    )
    writeOut('你可以运行 `toktaken status` 查看连接与上报状态，或 `toktaken upstream add <name>` 添加更多上报上游。\n')
  }
}

function formatExchangeError(error: DeviceAuthHttpError): string {
  switch (error.code) {
    case 'E_DEVICE_AUTH_NOT_APPROVED':
      return '浏览器端尚未点击「授权并创建设备」，请完成授权后再粘贴凭证重试。'
    case 'E_DEVICE_AUTH_CODE_INVALID':
      return '授权凭证不正确，请检查是否复制完整后重新粘贴。'
    case 'E_DEVICE_AUTH_SESSION_EXPIRED':
    case 'E_DEVICE_AUTH_CODE_EXPIRED':
      return '授权链接或凭证已过期。'
    case 'E_DEVICE_AUTH_SESSION_DENIED':
      return '该次授权请求已在浏览器中被拒绝。'
    case 'E_DEVICE_AUTH_SESSION_ALREADY_EXCHANGED':
      return '该授权凭证已被使用，无法重复换取密钥。'
    case 'E_DEVICE_AUTH_TOO_MANY_ATTEMPTS':
      return '凭证错误次数过多，本次授权已失效。'
    default:
      return error.message
  }
}

function formatExpiryTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
