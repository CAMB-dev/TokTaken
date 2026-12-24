export type NavBadgeTone =
  | 'blue'
  | 'purple'
  | 'indigo'
  | 'emerald'
  | 'sky'
  | 'cyan'
  | 'amber'
  | 'rose'

export interface ConsoleNavItem {
  id: string
  label: string
  to?: string
  icon: string
  filled?: boolean
  tone: NavBadgeTone
  disabled?: boolean
}

export const CONSOLE_NAV_ITEMS: ConsoleNavItem[] = [
  {
    id: 'overview',
    label: '概览',
    to: '/',
    icon: 'home',
    tone: 'blue',
  },
  {
    id: 'organizations',
    label: '个人与组织',
    to: '/organizations',
    icon: 'groups',
    tone: 'blue',
  },
  {
    id: 'telemetry',
    label: 'Token 统计',
    to: '/analytics',
    icon: 'auto_awesome',
    filled: true,
    tone: 'purple',
  },
  {
    id: 'harnesses',
    label: 'Harness 接入',
    icon: 'hub',
    tone: 'indigo',
    disabled: true,
  },
  {
    id: 'devices',
    label: '设备与密钥',
    to: '/devices',
    icon: 'badge',
    tone: 'emerald',
  },
  {
    id: 'security',
    label: '安全性与登录',
    to: '/security',
    icon: 'lock',
    tone: 'sky',
  },
  {
    id: 'models',
    label: '模型与成本',
    icon: 'account_balance_wallet',
    filled: true,
    tone: 'cyan',
    disabled: true,
  },
  {
    id: 'storage',
    label: '数据与存储',
    icon: 'toggle_off',
    tone: 'amber',
    disabled: true,
  },
]
