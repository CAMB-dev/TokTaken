import type {
  AnalyticsScopeRef,
  OrganizationListItem,
  OrganizationRole,
} from '@toktaken/shared'

export const ORGANIZATION_ROLE_LABELS: Record<OrganizationRole, string> = {
  owner: '创建人',
  admin: '管理员',
  member: '成员',
  viewer: '只读',
}

export function getOrganizationRoleLabel(role?: OrganizationRole | null): string {
  if (!role) return '成员'
  return ORGANIZATION_ROLE_LABELS[role] ?? role
}

export function getOrganizationMonogram(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return 'O'
  const words = trimmed.split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase()
  }
  return trimmed.slice(0, 2).toUpperCase()
}

export function toOrganizationScopeRef(org: OrganizationListItem): AnalyticsScopeRef {
  return {
    type: 'organization',
    id: String(org.id),
    slug: org.slug,
    name: org.name,
    role: org.role,
    avatarUrl: org.avatarUrl,
    memberCount: org.memberCount,
  }
}

const pad = (value: number) => String(value).padStart(2, '0')

/** 本地时区的 `YYYY-MM-DD`。 */
export function formatZhDate(value?: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 本地时区的 `YYYY-MM-DD HH:mm`，24 小时制。 */
export function formatZhDateTime(value?: string | null): string | null {
  const day = formatZhDate(value)
  if (!day || !value) return null
  const date = new Date(value)
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const ERROR_CODE_MESSAGES: Record<string, string> = {
  E_ORGANIZATION_SLUG_TAKEN: '组织标识（Slug）已被占用，请更换后重试',
  E_ORGANIZATION_OWNER_CANNOT_LEAVE: '创建人无法直接退出组织，请先将创建人身份转让给其他成员',
  E_ORGANIZATION_ROLE_FORBIDDEN: '当前角色权限不足，无法执行该操作',
  E_ORGANIZATION_INVITATION_EXPIRED: '该邀请链接已过期，请联系组织管理员重新获取',
  E_ORGANIZATION_INVITATION_REVOKED: '该邀请链接已失效，请联系组织管理员重新获取',
  E_ORGANIZATION_INVITATION_NOT_FOUND: '邀请链接无效或不存在',
  E_ORGANIZATION_NOT_FOUND: '未找到该组织，可能已被删除或你无权访问',
  E_ORGANIZATION_MEMBER_NOT_FOUND: '未找到目标成员，请刷新后重试',
}

export function extractApiErrorCode(err: unknown): string | null {
  const code = (err as { data?: { error?: { code?: unknown } } } | null)?.data?.error?.code
  return typeof code === 'string' && code.length > 0 ? code : null
}

export function formatOrganizationError(err: unknown, fallback = '操作失败，请稍后重试'): string {
  const code = extractApiErrorCode(err)
  if (code && ERROR_CODE_MESSAGES[code]) {
    return ERROR_CODE_MESSAGES[code]
  }

  const message = (err as { data?: { error?: { message?: unknown } } } | null)?.data?.error
    ?.message
  if (typeof message === 'string' && message.trim().length > 0) {
    return message
  }

  return fallback
}
