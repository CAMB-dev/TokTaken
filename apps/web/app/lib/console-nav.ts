import type { Component } from 'vue'
import {
  BarChart3,
  Cpu,
  Database,
  Home,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  Users,
} from '@lucide/vue'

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
  icon: Component
  tone: NavBadgeTone
  disabled?: boolean
}

export const CONSOLE_NAV_ITEMS: ConsoleNavItem[] = [
  {
    id: 'overview',
    label: '概览',
    to: '/',
    icon: Home,
    tone: 'blue',
  },
  {
    id: 'organizations',
    label: '个人与组织',
    to: '/organizations',
    icon: Users,
    tone: 'blue',
  },
  {
    id: 'telemetry',
    label: 'Token 统计',
    icon: BarChart3,
    tone: 'purple',
    disabled: true,
  },
  {
    id: 'harnesses',
    label: 'Harness 接入',
    icon: Cpu,
    tone: 'indigo',
    disabled: true,
  },
  {
    id: 'devices',
    label: '设备与密钥',
    to: '/devices',
    icon: MonitorSmartphone,
    tone: 'emerald',
  },
  {
    id: 'security',
    label: '安全性与登录',
    to: '/security',
    icon: ShieldCheck,
    tone: 'sky',
  },
  {
    id: 'models',
    label: '模型与成本',
    icon: Sparkles,
    tone: 'cyan',
    disabled: true,
  },
  {
    id: 'storage',
    label: '数据与存储',
    icon: Database,
    tone: 'amber',
    disabled: true,
  },
]
