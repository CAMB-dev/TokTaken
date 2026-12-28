import type { DeviceKind, DeviceStatus } from '@toktaken/shared'
import { extractApiErrorCode, formatZhDateTime } from '~/lib/organization-utils'

export interface DeviceKindOption {
  kind: DeviceKind
  label: string
  description: string
  icon: string
}

export const DEVICE_KIND_OPTIONS: ReadonlyArray<DeviceKindOption> = [
  { kind: 'desktop', label: '电脑', description: 'Windows 或 Linux 工作站', icon: 'desktop_windows' },
  { kind: 'mac', label: 'Mac', description: 'MacBook、Mac Studio 等', icon: 'laptop_mac' },
  { kind: 'server', label: '服务器', description: '物理机、云主机', icon: 'dns' },
  { kind: 'vm', label: '虚拟机', description: '沙箱、CI Runner', icon: 'deployed_code' },
  { kind: 'other', label: '其他', description: '容器、边缘设备', icon: 'memory' },
]

const KIND_OPTION_MAP = new Map<DeviceKind, DeviceKindOption>(
  DEVICE_KIND_OPTIONS.map((item) => [item.kind, item])
)

export function getDeviceKindOption(kind: DeviceKind): DeviceKindOption {
  return (
    KIND_OPTION_MAP.get(kind) ?? {
      kind: 'other',
      label: '其他',
      description: '容器、边缘设备',
      icon: 'memory',
    }
  )
}

export type DeviceStatusFilter = 'all' | DeviceStatus

/** 当设备数达到该阈值（满两行 3 列）时，将「注册设备」卡片置顶到网格首位，避免翻找。 */
export const DEVICE_CREATE_FIRST_THRESHOLD = 6

export const DEVICE_STATUS_FILTERS: ReadonlyArray<{
  value: DeviceStatusFilter
  label: string
}> = [
  { value: 'all', label: '全部' },
  { value: 'active', label: '使用中' },
  { value: 'revoked', label: '已吊销' },
]

export function formatDeviceLastSeen(value?: string | null): string {
  return formatZhDateTime(value) ?? '尚无上报'
}

export function formatDeviceClientVersion(version?: string | null): string {
  const trimmed = version?.trim()
  if (!trimmed) return 'CLI 版本未上报'
  return trimmed.startsWith('v') ? `CLI ${trimmed}` : `CLI v${trimmed}`
}

export function buildDeviceEnvSnippet(deviceKey: string, apiBaseUrl: string): string {
  const normalizedBase = apiBaseUrl.replace(/\/+$/, '')
  return [
    `export TOKTAKEN_API_URL="${normalizedBase}"`,
    `export TOKTAKEN_DEVICE_KEY="${deviceKey}"`,
  ].join('\n')
}

export function buildDeviceSetupCommand(apiBaseUrl: string): string {
  const normalizedBase = apiBaseUrl.replace(/\/+$/, '')
  return `npx @toktaken/harness-cli setup --api-url ${normalizedBase}`
}

export type DeviceCliCommandMode = 'npx' | 'global'

export interface DeviceCliCommandSpec {
  id: string
  title: string
  command: string
  description: string
}

export function buildDeviceCliCommands(
  apiBaseUrl: string,
  mode: DeviceCliCommandMode
): DeviceCliCommandSpec[] {
  const normalizedBase = apiBaseUrl.replace(/\/+$/, '')

  if (mode === 'global') {
    return [
      {
        id: 'install',
        title: '全局安装 CLI',
        command: 'npm i -g @toktaken/harness-cli',
        description: '安装后可直接在终端运行 toktaken 命令',
      },
      {
        id: 'setup',
        title: '首次授权接入',
        command: `toktaken setup --api-url ${normalizedBase}`,
        description: '通过浏览器授权绑定本机并启用上报插件',
      },
      {
        id: 'hub',
        title: '打开交互式控制台',
        command: 'toktaken',
        description: '统一管理 Harness 插件、历史同步与实时连接',
      },
    ]
  }

  return [
    {
      id: 'setup',
      title: '首次授权接入',
      command: buildDeviceSetupCommand(normalizedBase),
      description: '通过浏览器授权绑定本机并启用上报插件',
    },
    {
      id: 'hub',
      title: '打开交互式控制台',
      command: 'npx @toktaken/harness-cli',
      description: '统一管理 Harness 插件、历史同步与实时连接',
    },
    {
      id: 'sync',
      title: '补传历史数据',
      command: 'npx @toktaken/harness-cli sync all',
      description: '扫描并补传本机已有的历史会话记录',
    },
  ]
}

const DEVICE_ERROR_MESSAGES: Record<string, string> = {
  E_DEVICE_NOT_FOUND: '未找到该设备，可能已被删除',
  E_DEVICE_ACCESS_DENIED: '你没有权限操作该设备',
  E_DEVICE_ALREADY_REVOKED: '该设备已处于吊销状态，无法执行此操作',
  E_DEVICE_AUTH_SESSION_NOT_FOUND: '授权链接无效或不存在，请在终端重新发起授权',
  E_DEVICE_AUTH_SESSION_EXPIRED: '该授权请求已过期，请回到终端重新生成授权链接',
  E_DEVICE_AUTH_SESSION_DENIED: '该授权请求已被拒绝',
  E_DEVICE_AUTH_SESSION_ALREADY_APPROVED: '该授权请求已被确认，如需重新绑定请在终端重新发起',
  E_DEVICE_AUTH_SESSION_ALREADY_EXCHANGED: '该授权凭证已被终端使用',
  E_ORGANIZATION_ACCESS_DENIED: '只有组织创建人或管理员可以管理组织设备',
  E_VALIDATION_ERROR: '请检查表单内容是否填写正确',
}

export function formatDeviceError(err: unknown, fallback = '操作失败，请稍后重试'): string {
  const code = extractApiErrorCode(err)
  if (code && DEVICE_ERROR_MESSAGES[code]) {
    return DEVICE_ERROR_MESSAGES[code]
  }

  const message = (err as { data?: { error?: { message?: unknown } } } | null)?.data?.error
    ?.message
  if (typeof message === 'string' && message.trim().length > 0) {
    return message
  }

  return fallback
}
