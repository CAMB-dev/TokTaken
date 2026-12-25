import type { Tone } from '~/lib/tones'

export interface ConsoleNavItem {
  id: string
  label: string
  icon: string
  tone: Tone
  /** 缺省表示模块尚未开放 */
  to?: string
  /** 顶栏搜索的附加匹配词 */
  keywords?: string
}

export const CONSOLE_NAV_ITEMS: ConsoleNavItem[] = [
  { id: 'overview', label: '总览', to: '/', icon: 'home', tone: 'blue', keywords: 'home 首页 总览 概览' },
  {
    id: 'telemetry',
    label: 'Token 统计',
    to: '/analytics',
    icon: 'insights',
    tone: 'purple',
    keywords: 'token 分析 缓存 趋势 模型 延迟 analytics telemetry',
  },
  {
    id: 'organizations',
    label: '组织',
    to: '/organizations',
    icon: 'groups',
    tone: 'pink',
    keywords: '视图 组织 成员 邀请 org workspace scope view',
  },
  {
    id: 'devices',
    label: '设备与密钥',
    to: '/devices',
    icon: 'devices',
    tone: 'green',
    keywords: 'device key 电脑 mac 服务器 虚拟机',
  },
  {
    id: 'security',
    label: '安全性与登录',
    to: '/security',
    icon: 'lock',
    tone: 'cyan',
    keywords: '退出 github logto 手机号 oauth',
  },
  { id: 'harnesses', label: 'Harness 接入', icon: 'hub', tone: 'orange' },
  { id: 'models', label: '模型与成本', icon: 'account_balance_wallet', tone: 'yellow' },
  { id: 'storage', label: '数据与存储', icon: 'database', tone: 'blue' },
]
