import type { AnalyticsScopeRef, AuthSessionResponse } from '@toktaken/shared'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, watch } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { queryKeys } from '~/lib/query-keys'

export function toScopeHeader(scope: AnalyticsScopeRef): string {
  if (scope.type === 'organization') {
    return `org:${scope.slug}`
  }
  return 'personal'
}

export function useWorkspaceScope() {
  const queryClient = useQueryClient()
  const { user } = useAuthSessionQuery()
  const selectedScopeHeader = useState<string | null>('toktaken-workspace-scope', () => null)

  watch(
    () => user.value?.activeScope,
    (serverScope) => {
      if (serverScope && !selectedScopeHeader.value) {
        selectedScopeHeader.value = toScopeHeader(serverScope)
      }
    },
    { immediate: true }
  )

  const availableScopes = computed<AnalyticsScopeRef[]>(() => {
    if (!user.value) return []
    if (user.value.availableScopes.length > 0) {
      return user.value.availableScopes
    }
    return [user.value.activeScope]
  })

  const activeScope = computed<AnalyticsScopeRef | null>(() => {
    if (!user.value) return null
    if (!selectedScopeHeader.value) {
      return user.value.activeScope
    }
    const matched = availableScopes.value.find(
      (scope) => toScopeHeader(scope) === selectedScopeHeader.value
    )
    return matched ?? user.value.activeScope
  })

  const personalScope = computed<AnalyticsScopeRef | null>(
    () => availableScopes.value.find((scope) => scope.type === 'personal') ?? null
  )

  const organizationScopes = computed<AnalyticsScopeRef[]>(() =>
    availableScopes.value.filter((scope) => scope.type === 'organization')
  )

  const isOrganizationScope = computed(() => activeScope.value?.type === 'organization')

  const activeScopeLabel = computed(() => {
    if (!activeScope.value) return '个人空间'
    return activeScope.value.type === 'personal' ? '个人空间' : activeScope.value.name
  })

  async function selectScope(scope: AnalyticsScopeRef) {
    selectedScopeHeader.value = toScopeHeader(scope)

    const current = queryClient.getQueryData<AuthSessionResponse>(queryKeys.auth.session())
    if (current?.user) {
      queryClient.setQueryData<AuthSessionResponse>(queryKeys.auth.session(), {
        ...current,
        user: {
          ...current.user,
          activeScope: scope,
        },
      })
    }

    await queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() })
  }

  async function resetToPersonalScope() {
    if (personalScope.value) {
      await selectScope(personalScope.value)
      return
    }
    selectedScopeHeader.value = 'personal'
    await queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() })
  }

  return {
    activeScope,
    availableScopes,
    personalScope,
    organizationScopes,
    isOrganizationScope,
    activeScopeLabel,
    selectedScopeHeader,
    selectScope,
    resetToPersonalScope,
  }
}
