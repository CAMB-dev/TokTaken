import { OAUTH_FRONTEND_CALLBACK_PATH_PREFIX } from '@toktaken/shared'
import { AUTH_SESSION_STALE_TIME_MS } from '~/composables/queries/useAuthSessionQuery'
import { queryKeys } from '~/lib/query-keys'
import { authService } from '~/services/auth.service'

const PROTECTED_PREFIXES = ['/devices', '/organizations', '/security'] as const

function isOAuthCallbackRoute(path: string): boolean {
  return (
    path === OAUTH_FRONTEND_CALLBACK_PATH_PREFIX ||
    path.startsWith(`${OAUTH_FRONTEND_CALLBACK_PATH_PREFIX}/`)
  )
}

function isProtectedConsoleRoute(path: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

export default defineNuxtRouteMiddleware(async (to) => {
  if (isOAuthCallbackRoute(to.path)) {
    return
  }

  const { $queryClient } = useNuxtApp()
  const scopeHeaderState = useState<string | null>('toktaken-workspace-scope', () => null)

  let isAuthenticated: boolean

  try {
    const session = await $queryClient.ensureQueryData({
      queryKey: queryKeys.auth.session(),
      queryFn: () => authService.fetchSession(scopeHeaderState.value ?? undefined),
      staleTime: AUTH_SESSION_STALE_TIME_MS,
    })
    isAuthenticated = Boolean(session?.authenticated && session?.user)
  } catch {
    // Gracefully fall back to unauthenticated guest state if the API is temporarily offline.
    isAuthenticated = false
  }

  if (to.path === '/login') {
    if (isAuthenticated) {
      return navigateTo('/')
    }
    return
  }

  if (isProtectedConsoleRoute(to.path) && !isAuthenticated) {
    return navigateTo({
      path: '/login',
      query: {
        next: to.fullPath,
      },
    })
  }
})
