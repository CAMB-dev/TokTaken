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
  runSetupWizard,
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
  | 'setup'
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

    const connectionText = !hasAnyDeviceKey
      ? ui.yellow('未绑定设备密钥（建议先运行快速授权与配置向导）')
      : config.upstreams.length <= 1
        ? `${config.apiUrl} ${ui.dim(`· ${maskDeviceKey(config.deviceKey)}`)}`
        : `${enabledUpstreams.length}/${config.upstreams.length} 上游已启用 ${ui.dim(`· ${config.apiUrl}`)}`

    const reportingText = config.disabled
      ? ui.yellow('○ 已暂停 (disabled=true)')
      : `${ui.green('● 正常开启')}${config.debug ? ui.dim(' · 调试日志开启') : ''}`

    const installedPreview =
      installedStatuses.length > 0
        ? ` ${ui.dim(`(${installedStatuses.map((s) => s.harness).join(', ')})`)}`
        : ''
    const harnessText = `${installedStatuses.length} 已启用 / ${detectedStatuses.length} 已检测${installedPreview}`

    const relayText = relayPing
      ? ui.green(`Relay 运行中 (pid=${relayPing.pid})`)
      : ui.dim('Relay 按需待命')
    const queueText = `${pendingSpool} 条待发 ${ui.dim('·')} ${relayText}`

    writeOut(
      `\n${ui.banner(`TokTaken CLI v${CLI_VERSION} · 遥测控制台`)}\n${ui.railLine()}\n${ui.section('当前运行概览')}\n`
    )
    writeOut(
      `${ui.kvRows(
        [
          { key: '连接凭证', value: connectionText },
          { key: '全局上报', value: reportingText },
          { key: '上报插件', value: harnessText },
          { key: '队列中继', value: queueText },
        ],
        { sep: '', minKeyWidth: 8 }
      )}\n${ui.railLine()}\n`
    )

    const defaultAction: RootMenuAction = !hasAnyDeviceKey
      ? 'setup'
      : installedStatuses.length === 0
        ? 'harnesses'
        : 'status'

    let action: RootMenuAction
    try {
      action = await prompts.select<RootMenuAction>({
        message: '请选择要执行的操作',
        hint: '↑/↓ 选择 · 1-9 直达 · Enter 确认 · Esc 退出',
        defaultValue: defaultAction,
        options: [
          {
            value: 'setup',
            label: '快速授权与配置向导',
            hint: '浏览器授权绑定、配置插件与历史同步',
          },
          {
            value: 'harnesses',
            label: '配置 Harness 插件',
            hint: '勾选启用或卸载各工具的上报插件',
          },
          {
            value: 'sync',
            label: '同步 / 重报历史数据',
            hint: '增量补传或全量重报本机历史会话',
          },
          {
            value: 'status',
            label: '连接状态与待发队列',
            hint: '检测上游连通性、立即推送待发队列',
          },
          {
            value: 'upstreams',
            label: '多上游目标管理',
            hint: '查看、新增、启停或删除上报上游',
          },
          {
            value: 'config',
            label: '连接凭证与全局设置',
            hint: '更换密钥、暂停上报、超时与调试开关',
          },
          {
            value: 'relay',
            label: '实时中继服务 (Relay)',
            hint: '查看或停止本地 WebSocket 复用进程',
          },
          {
            value: 'doctor',
            label: '健康诊断与适配器列表',
            hint: '环境自检、死信队列与支持的适配器',
          },
          {
            value: 'exit',
            label: '退出控制台',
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
        case 'setup':
          await runSetupWizard({
            registry,
            paths,
            env,
            cliEntryPath,
            prompts,
            writeOut,
            writeErr,
            ui,
            suppressFooterHint: true,
            ...(fetchImpl ? { fetchImpl } : {}),
            ...(openBrowser !== undefined ? { openBrowser } : {}),
            ...(hasCustomStdout ? { hasCustomStdout: true } : {}),
          })
          break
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

  writeOut(`${ui.railLine()}\n${ui.section('同步 / 重新上报历史会话数据')}\n`)
  if (syncAdapters.length === 0) {
    writeOut(`${ui.statusLine('warn', '当前没有支持离线历史同步的 Harness 适配器。', 2)}\n`)
    return
  }

  const scope = await prompts.select<'all' | 'partial' | 'back'>({
    message: '请选择要同步的 Harness 范围',
    defaultValue: 'all',
    options: [
      {
        value: 'all',
        label: '全部上报',
        hint: `扫描所有支持历史同步的 Harness (${syncAdapters.length} 个)`,
      },
      {
        value: 'partial',
        label: '部分挑选 Harness',
        hint: '手动勾选需要扫描同步的 Harness',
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
      message: '请勾选需要同步历史数据的 Harness',
      options: syncAdapters.map((adapter) => {
        const status = statusMap.get(adapter.id)
        const installed = Boolean(status?.installed)
        const detected = Boolean(status?.detected)
        return {
          value: adapter.id,
          label: `${adapter.displayName} (${adapter.id})`,
          hint: installed ? '已启用' : detected ? '已检测到' : '未检测到',
          checked: hasAnyInstalled ? installed : detected,
        }
      }),
    })

    const pickedSet = new Set(pickedIds)
    targetAdapters = syncAdapters.filter((a) => pickedSet.has(a.id))
    if (targetAdapters.length === 0) {
      writeOut(`${ui.statusLine('info', '未选择任何 Harness，已取消同步。', 2)}\n`)
      return
    }
  }

  const rangeChoice = await prompts.select<'all' | '24h' | '7d' | '30d' | 'custom'>({
    message: '请选择扫描的时间范围',
    defaultValue: 'all',
    options: [
      { value: 'all', label: '全部历史', hint: '不限时间，扫描本机现存的所有会话记录' },
      { value: '24h', label: '最近 24 小时', hint: '仅同步过去 24 小时内的会话' },
      { value: '7d', label: '最近 7 天', hint: '仅同步过去 7 天内的会话' },
      { value: '30d', label: '最近 30 天', hint: '仅同步过去 30 天内的会话' },
      {
        value: 'custom',
        label: '自定义时间',
        hint: '输入相对时间（如 12h、14d）或 ISO 时间戳',
      },
    ],
  })

  let since: Date | undefined
  if (rangeChoice === 'custom') {
    const rawSince = await prompts.text({
      message: '请输入起始时间（如 48h、14d 或 2026-01-01T00:00:00Z）',
      placeholder: '7d',
      validate: (val) =>
        parseSinceOption(val) ? null : '时间格式无效，请输入如 24h、7d 或合法 ISO 时间戳',
    })
    since = parseSinceOption(rawSince)
  } else if (rangeChoice !== 'all') {
    since = parseSinceOption(rangeChoice)
  }

  const modeChoice = await prompts.select<'reupload' | 'incremental' | 'dry-run'>({
    message: '请选择同步模式',
    defaultValue: 'reupload',
    options: [
      {
        value: 'reupload',
        label: '重新上报全部记录（含已上报）',
        hint: '忽略本地游标全量重传，服务端自动按会话幂等去重',
      },
      {
        value: 'incremental',
        label: '仅补传未上报记录',
        hint: '基于本地游标增量扫描漏报的新会话记录',
      },
      {
        value: 'dry-run',
        label: '仅预览扫描结果 (Dry Run)',
        hint: '只统计本机会话轮次与请求数，不写入队列或发送请求',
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
        message: '检测到多个已启用上游，请选择推送目标',
        defaultValue: '__all__',
        options: [
          {
            value: '__all__',
            label: `全部已启用上游 (${enabledUpstreams.length} 个)`,
            hint: enabledUpstreams.map((u) => u.name).join(', '),
          },
          ...enabledUpstreams.map((u) => ({
            value: u.name,
            label: `仅推送到 ${u.name}`,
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
    writeOut(`${ui.statusLine('info', '扫描完成，没有需要同步的会话记录。', 2)}\n`)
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
      message: '状态与队列操作',
      defaultValue: pendingSpool > 0 ? 'flush' : 'back',
      options: [
        {
          value: 'flush',
          label: '立即刷新发送待发队列 (Flush)',
          hint: `当前待发 ${pendingSpool} 条记录`,
        },
        {
          value: 'refresh',
          label: '重新检测上游连通性',
        },
        {
          value: 'back',
          label: '返回主菜单',
        },
      ],
    })

    if (nextAction === 'back') return
    if (nextAction === 'refresh') continue

    const enabledUpstreams = config.upstreams.filter((u) => u.enabled)
    let targetUpstream: string | undefined
    if (enabledUpstreams.length > 1) {
      const pick = await prompts.select<string>({
        message: '请选择要刷新发送的上游',
        defaultValue: '__all__',
        options: [
          {
            value: '__all__',
            label: `全部已启用上游 (${enabledUpstreams.length} 个)`,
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
      message: '多上游管理操作',
      defaultValue: 'back',
      options: [
        {
          value: 'add-oauth',
          label: '新增上游（浏览器交互授权）',
          hint: '推荐：自动打开授权链接安全下发设备密钥',
        },
        {
          value: 'add-manual',
          label: '新增上游（手动输入 URL 与设备密钥）',
          hint: '适用于已有现成 tt_dev_... 设备密钥的场景',
        },
        {
          value: 'edit',
          label: '修改现有上游配置',
          hint: '更换地址、重新授权或调整超时时间',
        },
        {
          value: 'toggle',
          label: '启用 / 停用指定上游',
          hint: '暂停向某上游推送，不丢失待发队列',
        },
        {
          value: 'remove',
          label: '删除指定上游',
        },
        {
          value: 'back',
          label: '返回主菜单',
        },
      ],
    })

    if (subAction === 'back') return

    if (subAction === 'add-oauth') {
      const rawName = await prompts.text({
        message: '请输入新上游名称（如 staging、prod、team）',
        placeholder: 'staging',
        validate: (v) =>
          normalizeUpstreamName(v)
            ? null
            : '名称仅支持 1-48 位小写字母、数字、"."、"_" 或 "-"',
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
        message: '请输入新上游名称（如 staging、prod、team）',
        placeholder: 'staging',
        validate: (v) =>
          normalizeUpstreamName(v)
            ? null
            : '名称仅支持 1-48 位小写字母、数字、"."、"_" 或 "-"',
      })
      const apiUrl = await prompts.text({
        message: '请输入上游 API 地址',
        defaultValue: config.apiUrl,
        validate: (v) => (normalizeApiUrl(v) ? null : '请输入有效的 http:// 或 https:// 地址'),
      })
      const deviceKey = await prompts.text({
        message: '请输入该上游的设备密钥 (Device Key)',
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
        `\n${ui.statusLine(
          'success',
          `${result.created ? '已新增' : '已更新'}上游 "${result.upstream.name}" (${result.upstream.apiUrl})`
        )}\n`
      )
      continue
    }

    if (config.upstreams.length === 0) {
      writeOut(`${ui.statusLine('warn', '当前没有可操作的上游配置。', 2)}\n`)
      continue
    }

    const pickedName = await prompts.select<string>({
      message: '请选择目标上游',
      options: config.upstreams.map((u) => ({
        value: u.name,
        label: `${u.name}${u.primary ? ' (主上游)' : ''}`,
        hint: `[${u.enabled ? 'enabled' : 'disabled'}] ${u.apiUrl}`,
      })),
    })
    const target = config.upstreams.find((u) => u.name === pickedName)
    if (!target) continue

    if (subAction === 'toggle') {
      const nextEnabled = !target.enabled
      await updateUpstreamConfig(target.name, { enabled: nextEnabled }, paths)
      writeOut(
        `\n${ui.statusLine(
          'success',
          `上游 "${target.name}" 已${nextEnabled ? '启用 (enabled)' : '停用 (disabled)'}。`
        )}\n`
      )
      continue
    }

    if (subAction === 'remove') {
      const confirmed = await prompts.confirm({
        message: `确认从配置文件中删除上游 "${target.name}" (${target.apiUrl}) 吗？`,
        defaultValue: false,
      })
      if (confirmed) {
        const res = await removeUpstreamConfig(target.name, paths)
        writeOut(
          res.removed
            ? `\n${ui.statusLine('success', `已删除上游 "${target.name}"。`)}\n`
            : `\n${ui.statusLine('warn', `未在配置文件中找到上游 "${target.name}"（可能来自环境变量）。`)}\n`
        )
      }
      continue
    }

    if (subAction === 'edit') {
      const editMode = await prompts.select<'oauth' | 'manual' | 'timeout' | 'cancel'>({
        message: `修改上游 "${target.name}"`,
        options: [
          { value: 'oauth', label: '通过浏览器重新授权并更新密钥', hint: target.apiUrl },
          { value: 'manual', label: '手动修改服务器地址与设备密钥' },
          {
            value: 'timeout',
            label: `修改请求超时时间 (当前 ${target.timeoutMs}ms)`,
          },
          { value: 'cancel', label: '取消修改' },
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
          message: '新的设备密钥（直接回车保持现有密钥不变）',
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
        writeOut(`\n${ui.statusLine('success', `已更新上游 "${target.name}"。`)}\n`)
      } else if (editMode === 'timeout') {
        const rawTimeout = await prompts.text({
          message: '请求超时时间 (毫秒，>= 250)',
          defaultValue: String(target.timeoutMs),
          validate: (v) =>
            Number.isFinite(Number(v)) && Number(v) >= 250 ? null : '请输入 >= 250 的整数毫秒值',
        })
        await updateUpstreamConfig(target.name, { timeoutMs: Math.round(Number(rawTimeout)) }, paths)
        writeOut(`\n${ui.statusLine('success', `已更新上游 "${target.name}" 超时时间。`)}\n`)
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

    const subAction = await prompts.select<
      'reauth' | 'manual' | 'toggle-disabled' | 'toggle-debug' | 'timeout' | 'paths' | 'back'
    >({
      message: '连接凭证与全局设置',
      defaultValue: 'back',
      options: [
        {
          value: 'reauth',
          label: '浏览器重新授权（更换主设备密钥）',
          hint: config.apiUrl,
        },
        {
          value: 'manual',
          label: '手动设置服务器地址 / 设备密钥',
        },
        {
          value: 'toggle-disabled',
          label: config.disabled ? '恢复全局遥测上报' : '暂停全局遥测上报',
          hint: config.disabled ? '当前状态：已暂停' : '当前状态：正常开启',
        },
        {
          value: 'toggle-debug',
          label: config.debug ? '关闭调试日志 (Debug Off)' : '开启调试日志 (Debug On)',
          hint: paths.logFile,
        },
        {
          value: 'timeout',
          label: `修改默认请求超时 (当前 ${config.timeoutMs}ms)`,
        },
        {
          value: 'paths',
          label: '查看所有本地配置与状态目录路径',
        },
        {
          value: 'back',
          label: '返回主菜单',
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
        message: '服务器地址 (API URL)',
        defaultValue: config.apiUrl,
        validate: (v) => (normalizeApiUrl(v) ? null : '请输入有效的 http:// 或 https:// 地址'),
      })
      const nextKey = await prompts.text({
        message: '设备密钥（直接回车保持现有密钥不变）',
        placeholder: maskDeviceKey(config.deviceKey),
      })
      await updateStoredConfig(
        {
          apiUrl: nextUrl,
          ...(nextKey.trim() ? { deviceKey: nextKey.trim() } : {}),
        },
        paths
      )
      writeOut(`\n${ui.statusLine('success', `已保存连接配置至 ${paths.configFile}`)}\n`)
      continue
    }

    if (subAction === 'toggle-disabled') {
      const nextDisabled = !config.disabled
      await updateStoredConfig({ disabled: nextDisabled }, paths)
      writeOut(
        `\n${ui.statusLine(
          'success',
          nextDisabled ? '已暂停全局遥测上报。' : '已恢复全局遥测上报。'
        )}\n`
      )
      continue
    }

    if (subAction === 'toggle-debug') {
      const nextDebug = !config.debug
      await updateStoredConfig({ debug: nextDebug }, paths)
      writeOut(
        `\n${ui.statusLine(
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
      writeOut(`\n${ui.statusLine('success', '已更新默认请求超时时间。')}\n`)
      continue
    }

    if (subAction === 'paths') {
      writeOut(`\n${ui.section('本地文件与状态目录路径')}\n`)
      writeOut(
        `${ui.kvRows([
          { key: 'Config File', value: paths.configFile },
          { key: 'State Dir', value: paths.stateDir },
          { key: 'Spool Dir', value: paths.spoolDir },
          { key: 'Dead Letter', value: paths.deadLetterDir },
          { key: 'Cursors Dir', value: paths.cursorDir },
          { key: 'Relay Socket', value: paths.relaySocketPath },
          { key: 'Log File', value: paths.logFile },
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

    const relayOptions: Array<{ value: 'stop' | 'refresh' | 'back'; label: string; hint?: string }> =
      []
    if (ping) {
      relayOptions.push({
        value: 'stop',
        label: `停止当前运行中的中继进程 (pid=${ping.pid})`,
        hint: '下次产生实时上报时将自动按需拉起',
      })
    }
    relayOptions.push(
      { value: 'refresh', label: '刷新中继状态' },
      { value: 'back', label: '返回主菜单' }
    )

    const choice = await prompts.select<'stop' | 'refresh' | 'back'>({
      message: '实时中继服务操作',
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
      message: '诊断与适配器选项',
      defaultValue: 'back',
      options: [
        {
          value: 'list',
          label: '查看所有已注册的 Harness 适配器详情 (list)',
        },
        {
          value: 'rerun',
          label: '重新运行全面健康诊断 (doctor)',
        },
        {
          value: 'back',
          label: '返回主菜单',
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
