import type { AnalyticsScopeRef, AuthSessionResponse } from '@toktaken/shared'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, watch } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { queryKeys } from '~/lib/query-keys'

const SCOPE_STORAGE_KEY = 'toktaken-active-scope'

function readStoredScopeHeader(): string | null {
  if (!import.meta.client) return null
  try {
    return window.localStorage.getItem(SCOPE_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredScopeHeader(value: string) {
  if (!import.meta.client) return
  try {
    window.localStorage.setItem(SCOPE_STORAGE_KEY, value)
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function toScopeHeader(scope: AnalyticsScopeRef): string {
  if (scope.type === 'organization') {
    return `org:${scope.slug}`
  }
  return 'personal'
}

export function useWorkspaceScope() {
  const queryClient = useQueryClient()
  const { user } = useAuthSessionQuery()
  const selectedScopeHeader = useState<string | null>('toktaken-workspace-scope', () =>
    readStoredScopeHeader()
  )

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

  const activeOrganizationId = computed<number | null>(() => {
    if (activeScope.value?.type !== 'organization') return null
    const parsed = Number(activeScope.value.id)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null
  })

  const activeScopeLabel = computed(() => {
    if (!activeScope.value) return '个人视图'
    return activeScope.value.type === 'personal' ? '个人视图' : activeScope.value.name
  })

  async function selectScope(scope: AnalyticsScopeRef) {
    const header = toScopeHeader(scope)
    selectedScopeHeader.value = header
    writeStoredScopeHeader(header)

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
    writeStoredScopeHeader('personal')
    await queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() })
  }

  return {
    activeScope,
    activeOrganizationId,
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
