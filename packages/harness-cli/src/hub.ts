import {
  DiskSpoolStore,
  loadReporterConfig,
  maskDeviceKey,
  normalizeApiUrl,
  normalizeUpstreamName,
  RelayClient,
  removeUpstreamConfig,
  updateStoredConfig,
  updateUpstreamConfig,
  upsertUpstreamConfig,
  type HarnessRegistry,
  type ReporterPaths,
} from '@toktaken/harness-core'
import type { OpenBrowserFn } from './browser.js'
import {
  executeSpoolFlush,
  renderConfigShow,
  renderDoctorReport,
  renderHarnessList,
  renderRelayStatus,
  renderStatusReport,
  renderUpstreamList,
  stopRelayService,
} from './commands.js'
import { PromptCancelledError, type PromptAdapter } from './prompts.js'
import {
  runHarnessConfigurationStep,
  runPrimaryAuthorizationWizard,
  runUpstreamAuthorizationWizard,
} from './setup-wizard.js'
import {
  isSyncCapableAdapter,
  parseSinceOption,
  runHistoricalSync,
} from './sync-runner.js'
import { CLI_VERSION, createCliUi, type CliUi } from './ui.js'

export interface InteractiveHubOptions {
  registry: HarnessRegistry
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  cliEntryPath: string
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  writeErr: (chunk: string) => void
  ui?: CliUi
  fetchImpl?: typeof fetch
  openBrowser?: OpenBrowserFn | false
  hasCustomStdout?: boolean
}

type RootMenuAction =
  | 'harnesses'
  | 'sync'
  | 'status'
  | 'upstreams'
  | 'config'
  | 'relay'
  | 'doctor'
  | 'exit'

export async function runInteractiveHub(options: InteractiveHubOptions): Promise<number> {
  const {
    registry,
    paths,
    env,
    cliEntryPath,
    prompts,
    writeOut,
    writeErr,
    fetchImpl,
    openBrowser,
    hasCustomStdout,
  } = options
  const ui = options.ui ?? createCliUi({ useColor: false })

  while (true) {
    const snapshot = await collectOverviewSnapshot({ registry, paths, env })
    const { config, pendingSpool, statuses, relayPing } = snapshot

    const installedStatuses = statuses.filter((s) => s.installed)
    const detectedStatuses = statuses.filter((s) => s.detected)
    const enabledUpstreams = config.upstreams.filter((u) => u.enabled)
    const hasAnyDeviceKey =
      Boolean(config.deviceKey) || config.upstreams.some((u) => Boolean(u.deviceKey))

    const addressText = !hasAnyDeviceKey
      ? ui.yellow('未绑定设备（请先在「设备绑定与设置」中完成授权）')
      : config.upstreams.length <= 1
        ? `${config.apiUrl} ${ui.dim(`· ${maskDeviceKey(config.deviceKey)}`)}`
        : enabledUpstreams.length === config.upstreams.length
          ? `${config.apiUrl} ${ui.dim(`等 ${config.upstreams.length} 个地址`)}`
          : `${config.apiUrl} ${ui.dim(`(已开启 ${enabledUpstreams.length}/${config.upstreams.length} 个地址)`)}`

    const reportingText = config.disabled
      ? ui.yellow('○ 已暂停')
      : `${ui.green('● 正常')}${config.debug ? ui.dim(' · 调试日志已开') : ''}`

    const installedPreview =
      installedStatuses.length > 0
        ? ` ${ui.dim(`(${installedStatuses.map((s) => s.harness).join(', ')})`)}`
        : ''
    const pluginText =
      detectedStatuses.length === 0 && installedStatuses.length === 0
        ? ui.dim('本机暂未发现支持的编码工具')
        : `已启用 ${installedStatuses.length} 个 / 本机可用 ${detectedStatuses.length} 个${installedPreview}`

    const spoolText =
      pendingSpool > 0 ? ui.yellow(`${pendingSpool} 条数据待补发`) : '无待发数据'
    const serviceText = relayPing
      ? ui.green('实时连接运行中')
      : ui.dim('按需自动连接')
    const transferText = `${spoolText} ${ui.dim('·')} ${serviceText}`

    writeOut(
      `\n${ui.banner(`TokTaken CLI v${CLI_VERSION}`)}\n${ui.railLine()}\n${ui.section('运行状态')}\n`
    )
    writeOut(
      `${ui.kvRows(
        [
          { key: '上报地址', value: addressText },
          { key: '上报状态', value: reportingText },
          { key: '插件状态', value: pluginText },
          { key: '后台传输', value: transferText },
        ],
        { sep: '', minKeyWidth: 8 }
      )}\n${ui.railLine()}\n`
    )

    const defaultAction: RootMenuAction = !hasAnyDeviceKey
      ? 'config'
      : installedStatuses.length === 0
        ? 'harnesses'
        : 'status'

    let action: RootMenuAction
    try {
      action = await prompts.select<RootMenuAction>({
        message: '请选择操作',
        hint: '↑/↓ 选择 · 1-8 直达 · Enter 确认 · Esc 退出',
        defaultValue: defaultAction,
        options: [
          {
            value: 'harnesses',
            label: '管理上报插件',
            hint: '为本机编码工具开启或关闭自动上报',
          },
          {
            value: 'sync',
            label: '上报历史数据',
            hint: '将本机过往会话记录补传或重新上报',
          },
          {
            value: 'status',
            label: '连接与待发队列',
            hint: '测试服务器连通性、立即补发积压数据',
          },
          {
            value: 'upstreams',
            label: '管理上报地址',
            hint: '新增、停用或删除数据上报服务器',
          },
          {
            value: 'config',
            label: '设备绑定与设置',
            hint: '更换设备密钥、暂停上报或开启调试日志',
          },
          {
            value: 'relay',
            label: '后台实时服务',
            hint: '查看或停止后台实时数据推送进程',
          },
          {
            value: 'doctor',
            label: '环境自检与日志',
            hint: '排查上报异常、查看最近日志与支持的工具',
          },
          {
            value: 'exit',
            label: '退出',
            dividerBefore: true,
          },
        ],
      })
    } catch (error) {
      if (error instanceof PromptCancelledError) {
        writeOut(`${ui.footer('已退出 TokTaken 控制台。')}\n`)
        return 130
      }
      throw error
    }

    if (action === 'exit') {
      writeOut(`${ui.footer('已退出 TokTaken 控制台。')}\n`)
      return 0
    }

    try {
      switch (action) {
        case 'harnesses':
          await runHarnessConfigurationStep({
            registry,
            paths,
            env,
            cliEntryPath,
            prompts,
            writeOut,
            ui,
            didAuthorizeNewCredentials: false,
            suppressFooterHint: true,
            ...(fetchImpl ? { fetchImpl } : {}),
          })
          break
        case 'sync':
          await runHubSyncFlow({ registry, paths, env, prompts, writeOut, ui, fetchImpl })
          break
        case 'status':
          await runHubStatusFlow({ registry, paths, env, prompts, writeOut, ui, fetchImpl })
          break
        case 'upstreams':
          await runHubUpstreamsFlow({
            paths,
            env,
            prompts,
            writeOut,
            writeErr,
            ui,
            fetchImpl,
            openBrowser,
            hasCustomStdout,
          })
          break
        case 'config':
          await runHubConfigFlow({
            paths,
            env,
            prompts,
            writeOut,
            writeErr,
            ui,
            fetchImpl,
            openBrowser,
            hasCustomStdout,
          })
          break
        case 'relay':
          await runHubRelayFlow({ paths, prompts, writeOut, ui })
          break
        case 'doctor':
          await runHubDoctorFlow({ registry, paths, env, prompts, writeOut, ui, fetchImpl })
          break
      }
      writeOut(`${ui.footer()}\n`)
    } catch (error) {
      if (error instanceof PromptCancelledError) {
        writeOut(`${ui.footer('已取消当前操作，返回主菜单。')}\n`)
        continue
      }
      const message = error instanceof Error ? error.message : String(error)
      writeErr(`${ui.statusLine('error', `操作执行出错：${message}`)}\n${ui.footer()}\n`)
    }
  }
}

async function collectOverviewSnapshot(options: {
  registry: HarnessRegistry
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
}) {
  const { registry, paths, env } = options
  const config = await loadReporterConfig({ paths, env })
  const spool = new DiskSpoolStore({
    spoolDir: paths.spoolDir,
    deadLetterDir: paths.deadLetterDir,
  })
  const relayClient = new RelayClient({ socketPath: paths.relaySocketPath })

  const [pendingSpool, statuses, relayPing] = await Promise.all([
    spool.count(),
    Promise.all(registry.list().map((adapter) => adapter.getStatus())),
    relayClient.ping(),
  ])

  return { config, pendingSpool, statuses, relayPing }
}

async function runHubSyncFlow(options: {
  registry: HarnessRegistry
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  ui: CliUi
  fetchImpl: typeof fetch | undefined
}): Promise<void> {
  const { registry, paths, env, prompts, writeOut, ui, fetchImpl } = options
  const syncAdapters = registry.list().filter(isSyncCapableAdapter)

  writeOut(`${ui.railLine()}\n${ui.section('上报历史数据')}\n`)
  if (syncAdapters.length === 0) {
    writeOut(`${ui.statusLine('warn', '当前没有支持历史数据上报的编码工具。', 2)}\n`)
    return
  }

  const scope = await prompts.select<'all' | 'partial' | 'back'>({
    message: '请选择上报范围',
    defaultValue: 'all',
    options: [
      {
        value: 'all',
        label: '全部上报',
        hint: `扫描本机所有支持的工具 (${syncAdapters.length} 个)`,
      },
      {
        value: 'partial',
        label: '部分上报',
        hint: '手动勾选需要上报历史数据的工具',
      },
      {
        value: 'back',
        label: '返回主菜单',
        dividerBefore: true,
      },
    ],
  })

  if (scope === 'back') return

  let targetAdapters = syncAdapters
  if (scope === 'partial') {
    const statuses = await Promise.all(syncAdapters.map((a) => a.getStatus()))
    const statusMap = new Map(statuses.map((s) => [s.harness, s]))
    const hasAnyInstalled = statuses.some((s) => s.installed)

    const pickedIds = await prompts.multiSelect({
      message: '请勾选要上报历史数据的工具',
      options: syncAdapters.map((adapter) => {
        const status = statusMap.get(adapter.id)
        const installed = Boolean(status?.installed)
        const detected = Boolean(status?.detected)
        return {
          value: adapter.id,
          label: `${adapter.displayName} (${adapter.id})`,
          hint: installed ? '● 已启用' : detected ? '• 本机可用' : '○ 本机未安装',
          checked: hasAnyInstalled ? installed : detected,
        }
      }),
    })

    const pickedSet = new Set(pickedIds)
    targetAdapters = syncAdapters.filter((a) => pickedSet.has(a.id))
    if (targetAdapters.length === 0) {
      writeOut(`${ui.statusLine('info', '未选择任何工具，已取消。', 2)}\n`)
      return
    }
  }

  const rangeChoice = await prompts.select<'all' | '24h' | '7d' | '30d' | 'custom'>({
    message: '请选择时间范围',
    defaultValue: 'all',
    options: [
      { value: 'all', label: '全部历史', hint: '不限时间，扫描本机现存的所有会话记录' },
      { value: '24h', label: '最近 24 小时', hint: '仅上报过去 24 小时内的会话' },
      { value: '7d', label: '最近 7 天', hint: '仅上报过去 7 天内的会话' },
      { value: '30d', label: '最近 30 天', hint: '仅上报过去 30 天内的会话' },
      {
        value: 'custom',
        label: '自定义时间',
        hint: '输入如 12h、14d 或具体日期时间',
      },
    ],
  })

  let since: Date | undefined
  if (rangeChoice === 'custom') {
    const rawSince = await prompts.text({
      message: '请输入起始时间（如 48h、14d 或 2026-01-01T00:00:00Z）',
      placeholder: '7d',
      validate: (val) =>
        parseSinceOption(val) ? null : '时间格式无效，请输入如 24h、7d 或合法 ISO 时间',
    })
    since = parseSinceOption(rawSince)
  } else if (rangeChoice !== 'all') {
    since = parseSinceOption(rangeChoice)
  }

  const modeChoice = await prompts.select<'reupload' | 'incremental' | 'dry-run'>({
    message: '请选择上报方式',
    defaultValue: 'reupload',
    options: [
      {
        value: 'reupload',
        label: '全量重报（含已上报记录）',
        hint: '重新扫描全部会话，服务端自动去重不重复统计',
      },
      {
        value: 'incremental',
        label: '仅补传未上报记录',
        hint: '只上报上次同步之后新增的会话',
      },
      {
        value: 'dry-run',
        label: '仅扫描预览',
        hint: '只统计能扫到多少条会话，不实际发送',
      },
    ],
  })

  const includeReported = modeChoice !== 'incremental'
  const dryRun = modeChoice === 'dry-run'

  let targetUpstreams: string[] | undefined
  if (!dryRun) {
    const config = await loadReporterConfig({ paths, env })
    const enabledUpstreams = config.upstreams.filter((u) => u.enabled)
    if (enabledUpstreams.length > 1) {
      const upstreamChoice = await prompts.select<string>({
        message: '请选择要发往的上报地址',
        defaultValue: '__all__',
        options: [
          {
            value: '__all__',
            label: `全部已开启地址 (${enabledUpstreams.length} 个)`,
            hint: enabledUpstreams.map((u) => u.name).join(', '),
          },
          ...enabledUpstreams.map((u) => ({
            value: u.name,
            label: `仅发往 ${u.name}`,
            hint: u.apiUrl,
          })),
        ],
      })
      if (upstreamChoice !== '__all__') {
        targetUpstreams = [upstreamChoice]
      }
    }
  }

  writeOut(`${ui.railLine()}\n`)
  const result = await runHistoricalSync({
    adapters: targetAdapters,
    paths,
    env,
    writeOut,
    ui,
    includeReported,
    dryRun,
    ...(since ? { since } : {}),
    ...(targetUpstreams ? { targetUpstreams } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
  })

  if (!dryRun && result.totalTurns === 0) {
    writeOut(`${ui.statusLine('info', '扫描完成，没有需要上报的会话记录。', 2)}\n`)
  }
}

async function runHubStatusFlow(options: {
  registry: HarnessRegistry
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  ui: CliUi
  fetchImpl: typeof fetch | undefined
}): Promise<void> {
  const { registry, paths, env, prompts, writeOut, ui, fetchImpl } = options

  while (true) {
    writeOut(`${ui.railLine()}\n`)
    const { config, pendingSpool } = await renderStatusReport({
      registry,
      paths,
      env,
      writeOut,
      ui,
      embedded: true,
      ...(fetchImpl ? { fetchImpl } : {}),
    })

    writeOut(`${ui.railLine()}\n`)
    const nextAction = await prompts.select<'flush' | 'refresh' | 'back'>({
      message: '连接与队列操作',
      defaultValue: pendingSpool > 0 ? 'flush' : 'back',
      options: [
        {
          value: 'flush',
          label: '立即补发待发数据',
          hint: pendingSpool > 0 ? `当前有 ${pendingSpool} 条待发送` : '当前无积压数据',
        },
        {
          value: 'refresh',
          label: '重新测试连接',
        },
        {
          value: 'back',
          label: '返回主菜单',
          dividerBefore: true,
        },
      ],
    })

    if (nextAction === 'back') return
    if (nextAction === 'refresh') continue

    const enabledUpstreams = config.upstreams.filter((u) => u.enabled)
    let targetUpstream: string | undefined
    if (enabledUpstreams.length > 1) {
      const pick = await prompts.select<string>({
        message: '请选择要补发到的地址',
        defaultValue: '__all__',
        options: [
          {
            value: '__all__',
            label: `全部已开启地址 (${enabledUpstreams.length} 个)`,
          },
          ...enabledUpstreams.map((u) => ({
            value: u.name,
            label: u.name,
            hint: u.apiUrl,
          })),
        ],
      })
      if (pick !== '__all__') {
        targetUpstream = pick
      }
    }

    writeOut(`${ui.railLine()}\n`)
    await executeSpoolFlush({
      paths,
      env,
      writeOut,
      ui,
      ...(targetUpstream ? { upstream: targetUpstream } : {}),
      ...(fetchImpl ? { fetchImpl } : {}),
    })
  }
}

async function runHubUpstreamsFlow(options: {
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  writeErr: (chunk: string) => void
  ui: CliUi
  fetchImpl: typeof fetch | undefined
  openBrowser: OpenBrowserFn | false | undefined
  hasCustomStdout: boolean | undefined
}): Promise<void> {
  const { paths, env, prompts, writeOut, writeErr, ui, fetchImpl, openBrowser, hasCustomStdout } =
    options

  while (true) {
    writeOut(`${ui.railLine()}\n`)
    const config = await renderUpstreamList({ paths, env, writeOut, ui, embedded: true })
    writeOut(`${ui.railLine()}\n`)

    const subAction = await prompts.select<
      'add-oauth' | 'add-manual' | 'edit' | 'toggle' | 'remove' | 'back'
    >({
      message: '管理上报地址',
      defaultValue: 'back',
      options: [
        {
          value: 'add-oauth',
          label: '新增地址（浏览器登录绑定）',
          hint: '推荐：打开网页授权自动获取密钥',
        },
        {
          value: 'add-manual',
          label: '新增地址（手动填写密钥）',
          hint: '适合已有现成 tt_dev_... 密钥的场景',
        },
        {
          value: 'edit',
          label: '修改现有地址',
          hint: '更换地址、重新绑定或调整超时',
        },
        {
          value: 'toggle',
          label: '开启 / 暂停某个地址',
          hint: '暂停期间不会丢失待发数据',
        },
        {
          value: 'remove',
          label: '删除某个地址',
        },
        {
          value: 'back',
          label: '返回主菜单',
          dividerBefore: true,
        },
      ],
    })

    if (subAction === 'back') return

    if (subAction === 'add-oauth') {
      const rawName = await prompts.text({
        message: '给新地址起个名字（如 local、staging、team）',
        placeholder: 'staging',
        validate: (v) =>
          normalizeUpstreamName(v)
            ? null
            : '仅支持 1-48 位小写字母、数字、"."、"_" 或 "-"',
      })
      const name = normalizeUpstreamName(rawName)!
      await runUpstreamAuthorizationWizard({
        name,
        paths,
        env,
        prompts,
        writeOut,
        writeErr,
        ui,
        ...(fetchImpl ? { fetchImpl } : {}),
        ...(openBrowser !== undefined ? { openBrowser } : {}),
        ...(hasCustomStdout ? { hasCustomStdout: true } : {}),
      })
      continue
    }

    if (subAction === 'add-manual') {
      const rawName = await prompts.text({
        message: '给新地址起个名字（如 local、staging、team）',
        placeholder: 'staging',
        validate: (v) =>
          normalizeUpstreamName(v)
            ? null
            : '仅支持 1-48 位小写字母、数字、"."、"_" 或 "-"',
      })
      const apiUrl = await prompts.text({
        message: '服务器地址',
        defaultValue: config.apiUrl,
        validate: (v) => (normalizeApiUrl(v) ? null : '请输入有效的 http:// 或 https:// 地址'),
      })
      const deviceKey = await prompts.text({
        message: '设备密钥',
        placeholder: 'tt_dev_...',
        validate: (v) => (v.trim().length > 0 ? null : '设备密钥不能为空'),
      })

      const result = await upsertUpstreamConfig(
        {
          name: rawName,
          apiUrl,
          deviceKey: deviceKey.trim(),
          enabled: true,
        },
        paths
      )
      writeOut(
        `${ui.statusLine(
          'success',
          `${result.created ? '已新增' : '已更新'}上报地址 "${result.upstream.name}" (${result.upstream.apiUrl})`
        )}\n`
      )
      continue
    }

    if (config.upstreams.length === 0) {
      writeOut(`${ui.statusLine('warn', '当前没有可操作的上报地址。', 2)}\n`)
      continue
    }

    const pickedName = await prompts.select<string>({
      message: '请选择要操作的地址',
      options: config.upstreams.map((u) => ({
        value: u.name,
        label: `${u.name}${u.primary ? ' (默认)' : ''}`,
        hint: `${u.enabled ? '已开启' : '已暂停'} · ${u.apiUrl}`,
      })),
    })
    const target = config.upstreams.find((u) => u.name === pickedName)
    if (!target) continue

    if (subAction === 'toggle') {
      const nextEnabled = !target.enabled
      await updateUpstreamConfig(target.name, { enabled: nextEnabled }, paths)
      writeOut(
        `${ui.statusLine(
          'success',
          `地址 "${target.name}" 已${nextEnabled ? '开启' : '暂停'}。`
        )}\n`
      )
      continue
    }

    if (subAction === 'remove') {
      const confirmed = await prompts.confirm({
        message: `确认删除上报地址 "${target.name}" (${target.apiUrl}) 吗？`,
        defaultValue: false,
      })
      if (confirmed) {
        const res = await removeUpstreamConfig(target.name, paths)
        writeOut(
          res.removed
            ? `${ui.statusLine('success', `已删除地址 "${target.name}"。`)}\n`
            : `${ui.statusLine('warn', `未在配置文件中找到 "${target.name}"（可能来自环境变量）。`)}\n`
        )
      }
      continue
    }

    if (subAction === 'edit') {
      const editMode = await prompts.select<'oauth' | 'manual' | 'timeout' | 'cancel'>({
        message: `修改地址 "${target.name}"`,
        options: [
          { value: 'oauth', label: '通过浏览器重新登录绑定', hint: target.apiUrl },
          { value: 'manual', label: '手动修改服务器地址与密钥' },
          {
            value: 'timeout',
            label: `修改请求超时时间 (当前 ${target.timeoutMs}ms)`,
          },
          { value: 'cancel', label: '取消', dividerBefore: true },
        ],
      })

      if (editMode === 'oauth') {
        await runUpstreamAuthorizationWizard({
          name: target.name,
          defaultApiUrl: target.apiUrl,
          enabled: target.enabled,
          timeoutMs: target.timeoutMs,
          paths,
          env,
          prompts,
          writeOut,
          writeErr,
          ui,
          ...(fetchImpl ? { fetchImpl } : {}),
          ...(openBrowser !== undefined ? { openBrowser } : {}),
          ...(hasCustomStdout ? { hasCustomStdout: true } : {}),
        })
      } else if (editMode === 'manual') {
        const nextUrl = await prompts.text({
          message: '服务器地址',
          defaultValue: target.apiUrl,
          validate: (v) => (normalizeApiUrl(v) ? null : '请输入有效的 http:// 或 https:// 地址'),
        })
        const nextKey = await prompts.text({
          message: '新的设备密钥（直接回车保持不变）',
          placeholder: maskDeviceKey(target.deviceKey),
        })
        await upsertUpstreamConfig(
          {
            name: target.name,
            apiUrl: nextUrl,
            ...(nextKey.trim() ? { deviceKey: nextKey.trim() } : {}),
            enabled: target.enabled,
          },
          paths
        )
        writeOut(`${ui.statusLine('success', `已更新地址 "${target.name}"。`)}\n`)
      } else if (editMode === 'timeout') {
        const rawTimeout = await prompts.text({
          message: '请求超时时间 (毫秒，>= 250)',
          defaultValue: String(target.timeoutMs),
          validate: (v) =>
            Number.isFinite(Number(v)) && Number(v) >= 250 ? null : '请输入 >= 250 的整数毫秒值',
        })
        await updateUpstreamConfig(target.name, { timeoutMs: Math.round(Number(rawTimeout)) }, paths)
        writeOut(`${ui.statusLine('success', `已更新 "${target.name}" 的超时时间。`)}\n`)
      }
    }
  }
}

async function runHubConfigFlow(options: {
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  writeErr: (chunk: string) => void
  ui: CliUi
  fetchImpl: typeof fetch | undefined
  openBrowser: OpenBrowserFn | false | undefined
  hasCustomStdout: boolean | undefined
}): Promise<void> {
  const { paths, env, prompts, writeOut, writeErr, ui, fetchImpl, openBrowser, hasCustomStdout } =
    options

  while (true) {
    writeOut(`${ui.railLine()}\n`)
    const config = await renderConfigShow(paths, env, writeOut, ui, true)
    writeOut(`${ui.railLine()}\n`)

    const hasKey = Boolean(config.deviceKey)
    const subAction = await prompts.select<
      'reauth' | 'manual' | 'toggle-disabled' | 'toggle-debug' | 'timeout' | 'paths' | 'back'
    >({
      message: '设备绑定与设置',
      defaultValue: hasKey ? 'back' : 'reauth',
      options: [
        {
          value: 'reauth',
          label: hasKey ? '浏览器重新登录（更换设备密钥）' : '浏览器登录绑定本机设备',
          hint: config.apiUrl,
        },
        {
          value: 'manual',
          label: '手动修改上报地址与设备密钥',
        },
        {
          value: 'toggle-disabled',
          label: config.disabled ? '恢复数据上报' : '暂停数据上报',
          hint: config.disabled ? '当前：已暂停' : '当前：正常',
        },
        {
          value: 'toggle-debug',
          label: config.debug ? '关闭调试日志' : '开启调试日志',
          hint: paths.logFile,
        },
        {
          value: 'timeout',
          label: `修改请求超时时间 (当前 ${config.timeoutMs}ms)`,
        },
        {
          value: 'paths',
          label: '查看本地配置与缓存目录路径',
        },
        {
          value: 'back',
          label: '返回主菜单',
          dividerBefore: true,
        },
      ],
    })

    if (subAction === 'back') return

    if (subAction === 'reauth') {
      await runPrimaryAuthorizationWizard({
        defaultApiUrl: config.apiUrl,
        paths,
        env,
        prompts,
        writeOut,
        writeErr,
        ui,
        ...(fetchImpl ? { fetchImpl } : {}),
        ...(openBrowser !== undefined ? { openBrowser } : {}),
        ...(hasCustomStdout ? { hasCustomStdout: true } : {}),
      })
      continue
    }

    if (subAction === 'manual') {
      const nextUrl = await prompts.text({
        message: '服务器地址',
        defaultValue: config.apiUrl,
        validate: (v) => (normalizeApiUrl(v) ? null : '请输入有效的 http:// 或 https:// 地址'),
      })
      const nextKey = await prompts.text({
        message: '设备密钥（直接回车保持不变）',
        placeholder: maskDeviceKey(config.deviceKey),
      })
      await updateStoredConfig(
        {
          apiUrl: nextUrl,
          ...(nextKey.trim() ? { deviceKey: nextKey.trim() } : {}),
        },
        paths
      )
      writeOut(`${ui.statusLine('success', `已保存配置至 ${paths.configFile}`)}\n`)
      continue
    }

    if (subAction === 'toggle-disabled') {
      const nextDisabled = !config.disabled
      await updateStoredConfig({ disabled: nextDisabled }, paths)
      writeOut(
        `${ui.statusLine(
          'success',
          nextDisabled ? '已暂停数据上报。' : '已恢复数据上报。'
        )}\n`
      )
      continue
    }

    if (subAction === 'toggle-debug') {
      const nextDebug = !config.debug
      await updateStoredConfig({ debug: nextDebug }, paths)
      writeOut(
        `${ui.statusLine(
          'success',
          nextDebug ? `已开启调试日志（${paths.logFile}）。` : '已关闭调试日志。'
        )}\n`
      )
      continue
    }

    if (subAction === 'timeout') {
      const rawTimeout = await prompts.text({
        message: '请求超时时间 (毫秒，>= 250)',
        defaultValue: String(config.timeoutMs),
        validate: (v) =>
          Number.isFinite(Number(v)) && Number(v) >= 250 ? null : '请输入 >= 250 的整数毫秒值',
      })
      await updateStoredConfig({ timeoutMs: Math.round(Number(rawTimeout)) }, paths)
      writeOut(`${ui.statusLine('success', '已更新请求超时时间。')}\n`)
      continue
    }

    if (subAction === 'paths') {
      writeOut(`${ui.railLine()}\n${ui.section('本地配置与数据目录')}\n`)
      writeOut(
        `${ui.kvRows([
          { key: '配置文件', value: paths.configFile },
          { key: '状态目录', value: paths.stateDir },
          { key: '待发队列', value: paths.spoolDir },
          { key: '失败归档', value: paths.deadLetterDir },
          { key: '同步游标', value: paths.cursorDir },
          { key: '实时通道', value: paths.relaySocketPath },
          { key: '运行日志', value: paths.logFile },
        ])}\n`
      )
    }
  }
}

async function runHubRelayFlow(options: {
  paths: ReporterPaths
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  ui: CliUi
}): Promise<void> {
  const { paths, prompts, writeOut, ui } = options

  while (true) {
    writeOut(`${ui.railLine()}\n`)
    const ping = await renderRelayStatus({ paths, writeOut, ui, embedded: true })
    writeOut(`${ui.railLine()}\n`)

    const relayOptions: Array<{
      value: 'stop' | 'refresh' | 'back'
      label: string
      hint?: string
      dividerBefore?: boolean
    }> = []
    if (ping) {
      relayOptions.push({
        value: 'stop',
        label: `停止后台实时进程 (pid=${ping.pid})`,
        hint: '下次产生新对话时会自动重新启动',
      })
    }
    relayOptions.push(
      { value: 'refresh', label: '刷新运行状态' },
      { value: 'back', label: '返回主菜单', dividerBefore: true }
    )

    const choice = await prompts.select<'stop' | 'refresh' | 'back'>({
      message: '后台实时服务',
      defaultValue: 'back',
      options: relayOptions,
    })

    if (choice === 'back') return
    if (choice === 'refresh') continue
    if (choice === 'stop') {
      writeOut(`${ui.railLine()}\n`)
      await stopRelayService({ paths, writeOut, ui })
    }
  }
}

async function runHubDoctorFlow(options: {
  registry: HarnessRegistry
  paths: ReporterPaths
  env: NodeJS.ProcessEnv
  prompts: PromptAdapter
  writeOut: (chunk: string) => void
  ui: CliUi
  fetchImpl: typeof fetch | undefined
}): Promise<void> {
  const { registry, paths, env, prompts, writeOut, ui, fetchImpl } = options

  writeOut(`${ui.railLine()}\n`)
  await renderDoctorReport({
    registry,
    paths,
    env,
    writeOut,
    ui,
    embedded: true,
    ...(fetchImpl ? { fetchImpl } : {}),
  })

  while (true) {
    writeOut(`${ui.railLine()}\n`)
    const choice = await prompts.select<'list' | 'rerun' | 'back'>({
      message: '自检与工具列表',
      defaultValue: 'back',
      options: [
        {
          value: 'list',
          label: '查看支持的编码工具列表',
        },
        {
          value: 'rerun',
          label: '重新运行环境自检',
        },
        {
          value: 'back',
          label: '返回主菜单',
          dividerBefore: true,
        },
      ],
    })

    if (choice === 'back') return
    writeOut(`${ui.railLine()}\n`)
    if (choice === 'list') {
      renderHarnessList(registry, writeOut, ui, true)
    } else if (choice === 'rerun') {
      await renderDoctorReport({
        registry,
        paths,
        env,
        writeOut,
        ui,
        embedded: true,
        ...(fetchImpl ? { fetchImpl } : {}),
      })
    }
  }
}
