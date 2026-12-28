export type AnalyticsScopeType = 'personal' | 'organization'

export type OrganizationRole = 'owner' | 'admin' | 'member' | 'viewer'

/**
 * Lightweight scope reference used to identify an active or selectable
 * personal or organization analytics workspace.
 */
export interface AnalyticsScopeRef {
  type: AnalyticsScopeType
  id: string
  slug: string
  name: string
  role?: OrganizationRole
  avatarUrl?: string | null
  memberCount?: number
}

export interface OrganizationSummary {
  id: number
  slug: string
  name: string
  role: OrganizationRole
  avatarUrl: string | null
  memberCount?: number
  createdAt: string
}
