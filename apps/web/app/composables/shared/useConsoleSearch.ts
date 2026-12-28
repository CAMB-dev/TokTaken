import type { Ref } from 'vue'
import { computed } from 'vue'
import { useOrganizationsQuery } from '~/composables/queries/useOrganizationsQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { CONSOLE_NAV_ITEMS, CONSOLE_QUICK_SEARCH_ITEMS } from '~/lib/console-nav'

export interface ConsoleSearchResult {
  key: string
  to: string
  label: string
  icon: string
  group: '页面' | '组织视图'
}

/** 顶栏搜索：匹配已开放的页面（遵循当前深链接视图）与当前用户所属的组织视图。 */
export function useConsoleSearch(query: Ref<string>) {
  const { organizations } = useOrganizationsQuery()
  const {
    isOrganizationScope,
    isOrganizationAdmin,
    scopeOverviewPath,
    scopeOrgTrendsPath,
    scopeOrgRankingsPath,
    scopeOrgManagePath,
  } = useWorkspaceScope()

  const results = computed<ConsoleSearchResult[]>(() => {
    const needle = query.value.trim().toLowerCase()
    const matches = (text: string) => text.toLowerCase().includes(needle)

    const pages = [...CONSOLE_NAV_ITEMS, ...CONSOLE_QUICK_SEARCH_ITEMS].flatMap((item) => {
      if (item.scope === 'personal' && isOrganizationScope.value) return []
      if (item.scope === 'organization' && !isOrganizationScope.value) return []
      if (item.adminOnly && !isOrganizationAdmin.value) return []

      const target =
        item.id === 'overview'
          ? scopeOverviewPath.value
          : item.id === 'org-trends'
            ? scopeOrgTrendsPath.value
            : item.id === 'org-rankings'
              ? scopeOrgRankingsPath.value
              : item.id === 'org-manage'
                ? scopeOrgManagePath.value
                : item.to

      return target && matches(`${item.label} ${item.keywords ?? ''}`)
        ? [
            {
              key: `page:${item.id}`,
              to: target,
              label: item.label,
              icon: item.icon,
              group: '页面' as const,
            },
          ]
        : []
    })
    const orgs = organizations.value
      .filter((org) => matches(`${org.name} ${org.slug}`))
      .map((org) => ({
        key: `org:${org.slug}`,
        to: `/org/${encodeURIComponent(org.slug)}`,
        label: org.name,
        icon: 'corporate_fare',
        group: '组织视图' as const,
      }))
    return [...pages, ...orgs].slice(0, 10)
  })

  return { results }
}
