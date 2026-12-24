import type { AuthProviderDescriptor } from '@toktaken/shared'
import { ref } from 'vue'
import { authService } from '~/services/auth.service'

/**
 * Initiates a full-browser OAuth redirect to the backend provider entrypoint.
 */
export function useOAuthRedirect() {
  const redirectingProvider = ref<string | null>(null)

  function startOAuthLogin(provider: AuthProviderDescriptor, nextPath?: string) {
    if (!provider.enabled) return
    redirectingProvider.value = provider.id
    const url = authService.getOAuthLoginUrl(provider.id, nextPath, provider.redirectPath)
    window.location.assign(url)
  }

  return {
    redirectingProvider,
    startOAuthLogin,
  }
}
