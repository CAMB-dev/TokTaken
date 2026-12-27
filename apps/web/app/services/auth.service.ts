import type {
  ApiSuccessResponse,
  AuthLogoutResponse,
  AuthProviderDescriptor,
  AuthSessionResponse,
  OAuthCallbackRequest,
  OAuthCallbackResponse,
  OAuthProviderName,
  UpdateProfileVisibilityRequest,
  UpdateProfileVisibilityResponse,
} from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

/**
 * Fallback third-party provider metadata used when the API is temporarily unreachable
 * so the login card remains cleanly renderable in offline / bootstrap states.
 */
export const DEFAULT_AUTH_PROVIDERS: AuthProviderDescriptor[] = [
  {
    id: 'github',
    label: '使用 GitHub 登录',
    description: '通过 GitHub 账号快速登录开发者控制台',
    enabled: true,
    redirectPath: '/api/v1/auth/oauth/github/redirect',
  },
  {
    id: 'logto',
    label: '手机号登录',
    description: '通过 Logto 短信验证码无密码安全登录',
    enabled: true,
    redirectPath: '/api/v1/auth/oauth/logto/redirect',
  },
]

export const GUEST_FALLBACK_SESSION: AuthSessionResponse = {
  authenticated: false,
  user: null,
  providers: DEFAULT_AUTH_PROVIDERS,
}

function normalizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/'
  }
  return nextPath
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '')
}

/**
 * Pure HTTP & browser-redirect transport adapter for authentication endpoints.
 * UI components MUST NOT call services directly; consume via composables.
 */
export const authService = {
  async fetchSession(scopeHeader?: string): Promise<AuthSessionResponse> {
    const client = useApiClient(scopeHeader)
    const response = await client<ApiSuccessResponse<AuthSessionResponse>>('/api/v1/auth/session')
    return response.data
  },

  async logout(): Promise<AuthLogoutResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<AuthLogoutResponse>>('/api/v1/auth/logout', {
      method: 'POST',
    })
    return response.data
  },

  async updateProfileVisibility(
    payload: UpdateProfileVisibilityRequest
  ): Promise<UpdateProfileVisibilityResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<UpdateProfileVisibilityResponse>>(
      '/api/v1/account/profile/visibility',
      {
        method: 'PATCH',
        body: payload,
      }
    )
    return response.data
  },

  async completeOAuthCallback(
    provider: OAuthProviderName,
    payload: OAuthCallbackRequest,
    scopeHeader?: string
  ): Promise<OAuthCallbackResponse> {
    const client = useApiClient(scopeHeader)
    const response = await client<ApiSuccessResponse<OAuthCallbackResponse>>(
      `/api/v1/auth/oauth/${provider}/callback`,
      {
        method: 'POST',
        body: payload,
      }
    )
    return response.data
  },

  getOAuthLoginUrl(
    provider: OAuthProviderName,
    nextPath?: string,
    redirectPath?: string
  ): string {
    const runtimeConfig = useRuntimeConfig()
    const baseUrl = normalizeBaseUrl(runtimeConfig.public.apiBaseUrl)
    const path = redirectPath || `/api/v1/auth/oauth/${provider}/redirect`
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    const safeNext = normalizeNextPath(nextPath)
    const query = new URLSearchParams({ next: safeNext }).toString()

    return `${baseUrl}${normalizedPath}?${query}`
  },
}
