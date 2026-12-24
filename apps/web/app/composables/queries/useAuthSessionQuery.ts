import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import {
  authService,
  DEFAULT_AUTH_PROVIDERS,
  GUEST_FALLBACK_SESSION,
} from '~/services/auth.service'

export const AUTH_SESSION_STALE_TIME_MS = 60_000

export function useAuthSessionQuery() {
  const scopeHeaderState = useState<string | null>('toktaken-workspace-scope', () => null)

  const query = useQuery({
    queryKey: queryKeys.auth.session(),
    queryFn: () => authService.fetchSession(scopeHeaderState.value ?? undefined),
    staleTime: AUTH_SESSION_STALE_TIME_MS,
    retry: false,
  })

  const session = computed(() => query.data.value ?? GUEST_FALLBACK_SESSION)
  const isAuthenticated = computed(() =>
    Boolean(query.data.value?.authenticated && query.data.value?.user)
  )
  const user = computed(() => query.data.value?.user ?? null)
  const providers = computed(() =>
    query.data.value?.providers?.length ? query.data.value.providers : DEFAULT_AUTH_PROVIDERS
  )

  return {
    ...query,
    session,
    isAuthenticated,
    user,
    providers,
  }
}
