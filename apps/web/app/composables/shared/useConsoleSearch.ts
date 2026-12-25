import type { Ref } from 'vue'
import { computed } from 'vue'
import { useOrganizationsQuery } from '~/composables/queries/useOrganizationsQuery'
import { CONSOLE_NAV_ITEMS } from '~/lib/console-nav'

export interface ConsoleSearchResult {
  to: string
  label: string
  icon: string
  group: '页面' | '组织'
}

/** 顶栏搜索：匹配已开放的页面与当前用户所属的组织。 */
export function useConsoleSearch(query: Ref<string>) {
  const { organizations } = useOrganizationsQuery()

  const results = computed<ConsoleSearchResult[]>(() => {
    const needle = query.value.trim().toLowerCase()
    const matches = (text: string) => text.toLowerCase().includes(needle)

    const pages = CONSOLE_NAV_ITEMS.flatMap((item) =>
      item.to && matches(`${item.label} ${item.keywords ?? ''}`)
        ? [{ to: item.to, label: item.label, icon: item.icon, group: '页面' as const }]
        : []
    )
    const orgs = organizations.value
      .filter((org) => matches(`${org.name} ${org.slug}`))
      .map((org) => ({
        to: `/organizations/${org.id}`,
        label: org.name,
        icon: 'corporate_fare',
        group: '组织' as const,
      }))
    return [...pages, ...orgs].slice(0, 10)
  })

  return { results }
}
