import type {
  AuthSessionResponse,
  OAuthCallbackRequest,
  OAuthProviderName,
} from '@toktaken/shared'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { authService, DEFAULT_AUTH_PROVIDERS } from '~/services/auth.service'

export interface CompleteOAuthCallbackVariables {
  provider: OAuthProviderName
  payload: OAuthCallbackRequest
}

export function useOAuthCallbackMutation() {
  const queryClient = useQueryClient()
  const scopeHeaderState = useState<string | null>('toktaken-workspace-scope', () => null)

  return useMutation({
    mutationFn: ({ provider, payload }: CompleteOAuthCallbackVariables) =>
      authService.completeOAuthCallback(provider, payload, scopeHeaderState.value ?? undefined),
    onSuccess: (result) => {
      const previous = queryClient.getQueryData<AuthSessionResponse>(queryKeys.auth.session())
      const nextSession: AuthSessionResponse = {
        authenticated: true,
        user: result.user,
        providers: previous?.providers?.length ? previous.providers : DEFAULT_AUTH_PROVIDERS,
      }

      queryClient.setQueryData<AuthSessionResponse>(queryKeys.auth.session(), nextSession)
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.all })
    },
  })
}
