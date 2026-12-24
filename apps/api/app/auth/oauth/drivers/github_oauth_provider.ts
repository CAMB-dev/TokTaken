import type { GitHubOAuthConfig } from '#config/oauth'
import {
  OAuthExchangeFailedException,
  OAuthProviderNotConfiguredException,
} from '#exceptions/auth_exception'
import {
  type FetchLike,
  type OAuthAuthorizationUrlParams,
  type OAuthCodeExchangeParams,
  type OAuthExternalProfile,
  OAuthProviderContract,
} from '#auth/oauth/contracts/oauth_provider_contract'

interface GitHubTokenResponse {
  access_token?: string
  token_type?: string
  scope?: string
  error?: string
  error_description?: string
}

interface GitHubUserResponse {
  id?: number | string
  login?: string
  name?: string | null
  email?: string | null
  avatar_url?: string | null
  [key: string]: unknown
}

interface GitHubEmailRecord {
  email?: string
  primary?: boolean
  verified?: boolean
}

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize'
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token'
const GITHUB_USER_URL = 'https://api.github.com/user'
const GITHUB_USER_EMAILS_URL = 'https://api.github.com/user/emails'

export default class GitHubOAuthProvider extends OAuthProviderContract {
  readonly name = 'github' as const
  readonly label = 'GitHub 登录'
  readonly description = '使用 GitHub 账号快速登录'
  readonly usesPkce = false

  constructor(
    private readonly config: GitHubOAuthConfig,
    private readonly fetchImpl: FetchLike = globalThis.fetch
  ) {
    super()
  }

  isConfigured(): boolean {
    return Boolean(this.config.clientId?.trim() && this.config.clientSecret?.trim())
  }

  buildAuthorizationUrl(params: OAuthAuthorizationUrlParams): string {
    if (!this.isConfigured()) {
      throw new OAuthProviderNotConfiguredException(this.name)
    }

    const url = new URL(GITHUB_AUTHORIZE_URL)
    url.searchParams.set('client_id', this.config.clientId!)
    url.searchParams.set('redirect_uri', this.config.callbackUrl)
    url.searchParams.set('scope', 'read:user user:email')
    url.searchParams.set('state', params.state)
    return url.toString()
  }

  async exchangeCodeForProfile(params: OAuthCodeExchangeParams): Promise<OAuthExternalProfile> {
    if (!this.isConfigured()) {
      throw new OAuthProviderNotConfiguredException(this.name)
    }

    const accessToken = await this.exchangeAuthorizationCode(params.code)
    const userPayload = await this.fetchUserProfile(accessToken)
    const email =
      normalizeOptionalString(userPayload.email) ??
      (await this.fetchPrimaryVerifiedEmail(accessToken))

    if (
      userPayload.id === undefined ||
      userPayload.id === null ||
      String(userPayload.id).trim() === ''
    ) {
      throw new OAuthExchangeFailedException(
        this.name,
        'GitHub user response did not include an id.'
      )
    }

    const displayName =
      normalizeOptionalString(userPayload.name) ??
      normalizeOptionalString(userPayload.login) ??
      'GitHub User'

    return {
      provider: this.name,
      providerAccountId: String(userPayload.id),
      displayName,
      email,
      phoneNumber: null,
      avatarUrl: normalizeOptionalString(userPayload.avatar_url),
      rawProfile: userPayload,
    }
  }

  private async exchangeAuthorizationCode(code: string): Promise<string> {
    let response: Response
    try {
      response = await this.fetchImpl(GITHUB_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
          code,
          redirect_uri: this.config.callbackUrl,
        }),
      })
    } catch (error) {
      throw new OAuthExchangeFailedException(
        this.name,
        'Unable to reach GitHub token endpoint.',
        error
      )
    }

    if (!response.ok) {
      throw new OAuthExchangeFailedException(
        this.name,
        `GitHub token endpoint returned HTTP ${response.status}.`
      )
    }

    const payload = (await response.json()) as GitHubTokenResponse
    if (payload.error || !payload.access_token) {
      throw new OAuthExchangeFailedException(
        this.name,
        payload.error_description || payload.error || 'Missing access_token in GitHub response.'
      )
    }

    return payload.access_token
  }

  private async fetchUserProfile(accessToken: string): Promise<GitHubUserResponse> {
    let response: Response
    try {
      response = await this.fetchImpl(GITHUB_USER_URL, {
        method: 'GET',
        headers: {
          'Accept': 'application/vnd.github+json',
          'Authorization': `Bearer ${accessToken}`,
          'User-Agent': 'TokTaken',
        },
      })
    } catch (error) {
      throw new OAuthExchangeFailedException(
        this.name,
        'Unable to reach GitHub user profile endpoint.',
        error
      )
    }

    if (!response.ok) {
      throw new OAuthExchangeFailedException(
        this.name,
        `GitHub user profile endpoint returned HTTP ${response.status}.`
      )
    }

    return (await response.json()) as GitHubUserResponse
  }

  private async fetchPrimaryVerifiedEmail(accessToken: string): Promise<string | null> {
    try {
      const response = await this.fetchImpl(GITHUB_USER_EMAILS_URL, {
        method: 'GET',
        headers: {
          'Accept': 'application/vnd.github+json',
          'Authorization': `Bearer ${accessToken}`,
          'User-Agent': 'TokTaken',
        },
      })

      if (!response.ok) {
        return null
      }

      const emails = (await response.json()) as GitHubEmailRecord[]
      if (!Array.isArray(emails)) {
        return null
      }

      const primaryVerified = emails.find(
        (entry) => entry.primary && entry.verified && normalizeOptionalString(entry.email)
      )
      if (primaryVerified?.email) {
        return primaryVerified.email.trim()
      }

      const firstVerified = emails.find(
        (entry) => entry.verified && normalizeOptionalString(entry.email)
      )
      return firstVerified?.email ? firstVerified.email.trim() : null
    } catch {
      return null
    }
  }
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}
