import type {
  HarnessAdapter,
  HarnessInstallResult,
  HarnessRegistry,
  HarnessStatusInfo,
} from '@toktaken/harness-core'
import { CLI_VERSION, type CliUi } from './ui.js'

export interface HarnessUpdateEntry {
  adapter: HarnessAdapter
  previousStatus: HarnessStatusInfo
  result: HarnessInstallResult
}

export async function collectHarnessStatuses(
  registry: HarnessRegistry,
  options: { targetDir?: string; expectedPluginVersion?: string } = {}
): Promise<HarnessStatusInfo[]> {
  const expectedPluginVersion = options.expectedPluginVersion ?? CLI_VERSION
  return Promise.all(
    registry.list().map((adapter) =>
      adapter.getStatus({
        expectedPluginVersion,
        ...(options.targetDir ? { targetDir: options.targetDir } : {}),
      })
    )
  )
}

export function getOutdatedHarnessStatuses(
  statuses: readonly HarnessStatusInfo[]
): HarnessStatusInfo[] {
  return statuses.filter((status) => status.installed && Boolean(status.pluginUpdateAvailable))
}

export function formatInstalledPluginVersion(
  version: string | null | undefined,
  locale: 'zh' | 'en' = 'zh'
): string {
  if (version) {
    return `v${version}`
  }
  return locale === 'zh' ? '旧版（未记录版本）' : 'unknown'
}

export function formatPluginVersionTransition(
  status: Pick<HarnessStatusInfo, 'installedPluginVersion' | 'bundledPluginVersion'>,
  locale: 'zh' | 'en' = 'zh'
): string {
  const from = formatInstalledPluginVersion(status.installedPluginVersion, locale)
  const to = `v${status.bundledPluginVersion ?? CLI_VERSION}`
  return locale === 'zh' ? `${from} → ${to}` : `${from} -> ${to}`
}

export function renderOutdatedPluginsCallout(
  outdatedStatuses: readonly HarnessStatusInfo[],
  ui: CliUi,
  options: { actionHint?: string } = {}
): string {
  if (outdatedStatuses.length === 0) {
    return ''
  }

  const lines: string[] = [
    ui.statusLine(
      'warn',
      ui.yellow(
        ui.bold(
          `检测到 ${outdatedStatuses.length} 个已安装的 Harness 插件与当前 CLI (v${CLI_VERSION}) 版本不一致：`
        )
      )
    ),
  ]

  for (const item of outdatedStatuses) {
    const transition = formatPluginVersionTransition(item, 'zh')
    lines.push(
      ui.railLine(
        `    ${ui.yellow('•')} ${ui.bold(item.harness)} ${ui.dim(`(${item.displayName})`)}  ${ui.yellow(transition)}`,
        6
      )
    )
  }

  const actionHint =
    options.actionHint ??
    '请运行 `toktaken update` 一键更新插件，以同步当前 CLI 内置的最新修复与上报能力。'
  lines.push(ui.statusLine('warn', ui.yellow(actionHint)))
  return `${lines.join('\n')}\n`
}

export async function updateHarnessesToBundledVersion(options: {
  targets: ReadonlyArray<{ adapter: HarnessAdapter; previousStatus: HarnessStatusInfo }>
  cliEntryPath: string
  targetDir?: string
  writeOut: (chunk: string) => void
  ui: CliUi
  locale?: 'zh' | 'en'
}): Promise<HarnessUpdateEntry[]> {
  const { targets, cliEntryPath, targetDir, writeOut, ui, locale = 'en' } = options
  const updated: HarnessUpdateEntry[] = []

  for (const { adapter, previousStatus } of targets) {
    const result = await adapter.install({
      nodePath: process.execPath,
      cliEntryPath,
      pluginVersion: CLI_VERSION,
      ...(targetDir ? { targetDir } : {}),
    })
    updated.push({ adapter, previousStatus, result })

    if (locale === 'zh') {
      const transition = previousStatus.installed
        ? formatPluginVersionTransition(previousStatus, 'zh')
        : `v${CLI_VERSION}`
      writeOut(
        `${ui.statusLine(
          'success',
          `[${result.harness}] 已更新插件 (${transition})：${result.targetPath}`,
          2
        )}\n`
      )
    } else {
      const verb = previousStatus.pluginUpdateAvailable
        ? `Updated (${formatPluginVersionTransition(previousStatus, 'en')})`
        : previousStatus.installed
          ? `Refreshed (v${CLI_VERSION})`
          : `Installed (v${CLI_VERSION})`
      writeOut(`${ui.statusLine('success', `[${result.harness}] ${verb} at ${result.targetPath}`)}\n`)
    }

    for (const warning of result.warnings ?? []) {
      writeOut(`${ui.statusLine('warn', warning, 4)}\n`)
    }
  }

  return updated
}
