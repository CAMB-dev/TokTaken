import type { AuthSessionResponse } from '@toktaken/shared'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { clearStoredScopeHeader } from '~/lib/scope-routes'
import { authService, DEFAULT_AUTH_PROVIDERS } from '~/services/auth.service'

export function useLogoutMutation() {
  const queryClient = useQueryClient()
  const scopeHeaderState = useState<string | null>('toktaken-workspace-scope', () => null)

  return useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: async () => {
      const previous = queryClient.getQueryData<AuthSessionResponse>(queryKeys.auth.session())
      const nextGuestSession: AuthSessionResponse = {
        authenticated: false,
        user: null,
        providers: previous?.providers?.length ? previous.providers : DEFAULT_AUTH_PROVIDERS,
      }

      scopeHeaderState.value = null
      clearStoredScopeHeader()
      queryClient.setQueryData<AuthSessionResponse>(queryKeys.auth.session(), nextGuestSession)
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.all })
      await navigateTo('/')
    },
  })
}
