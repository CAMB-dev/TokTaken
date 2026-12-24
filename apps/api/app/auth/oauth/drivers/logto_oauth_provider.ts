import type { LogtoOAuthConfig } from '#config/oauth'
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

interface LogtoTokenResponse {
  access_token?: string
  id_token?: string
  token_type?: string
  error?: string
  error_description?: string
}

interface LogtoUserInfoResponse {
  sub?: string
  name?: string | null
  username?: string | null
  email?: string | null
  phone_number?: string | null
  picture?: string | null
  [key: string]: unknown
}

export default class LogtoOAuthProvider extends OAuthProviderContract {
  readonly name = 'logto' as const
  readonly label = '手机号登录'
  readonly description = '通过手机号验证码安全登录'
  readonly usesPkce = true

  constructor(
    private readonly config: LogtoOAuthConfig,
    private readonly fetchImpl: FetchLike = globalThis.fetch
  ) {
    super()
  }

  private get normalizedEndpoint(): string {
    return (this.config.endpoint ?? '').trim().replace(/\/+$/, '')
  }

  isConfigured(): boolean {
    return Boolean(
      this.normalizedEndpoint && this.config.appId?.trim() && this.config.appSecret?.trim()
    )
  }

  buildAuthorizationUrl(params: OAuthAuthorizationUrlParams): string {
    if (!this.isConfigured()) {
      throw new OAuthProviderNotConfiguredException(this.name)
    }

    const url = new URL(`${this.normalizedEndpoint}/oidc/auth`)
    url.searchParams.set('client_id', this.config.appId!)
    url.searchParams.set('redirect_uri', this.config.callbackUrl)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', this.config.scopes || 'openid profile phone email')
    url.searchParams.set('state', params.state)

    if (params.nonce) {
      url.searchParams.set('nonce', params.nonce)
    }

    if (params.codeChallenge) {
      url.searchParams.set('code_challenge', params.codeChallenge)
      url.searchParams.set('code_challenge_method', 'S256')
    }

    return url.toString()
  }

  async exchangeCodeForProfile(params: OAuthCodeExchangeParams): Promise<OAuthExternalProfile> {
    if (!this.isConfigured()) {
      throw new OAuthProviderNotConfiguredException(this.name)
    }

    const accessToken = await this.exchangeAuthorizationCode(params)
    const userInfo = await this.fetchUserInfo(accessToken)

    const subject = normalizeOptionalString(userInfo.sub)
    if (!subject) {
      throw new OAuthExchangeFailedException(
        this.name,
        'Logto userinfo response did not include a sub identifier.'
      )
    }

    const phoneNumber = normalizeOptionalString(userInfo.phone_number)
    const displayName =
      normalizeOptionalString(userInfo.name) ??
      normalizeOptionalString(userInfo.username) ??
      maskPhoneNumber(phoneNumber) ??
      'TokTaken User'

    return {
      provider: this.name,
      providerAccountId: subject,
      displayName,
      email: normalizeOptionalString(userInfo.email),
      phoneNumber,
      avatarUrl: normalizeOptionalString(userInfo.picture),
      rawProfile: userInfo,
    }
  }

  private async exchangeAuthorizationCode(params: OAuthCodeExchangeParams): Promise<string> {
    const basicToken = Buffer.from(`${this.config.appId!}:${this.config.appSecret!}`).toString(
      'base64'
    )
    const formBody = new URLSearchParams({
      grant_type: 'authorization_code',
      code: params.code,
      redirect_uri: this.config.callbackUrl,
    })

    if (params.codeVerifier) {
      formBody.set('code_verifier', params.codeVerifier)
    }

    let response: Response
    try {
      response = await this.fetchImpl(`${this.normalizedEndpoint}/oidc/token`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${basicToken}`,
        },
        body: formBody.toString(),
      })
    } catch (error) {
      throw new OAuthExchangeFailedException(
        this.name,
        'Unable to reach Logto token endpoint.',
        error
      )
    }

    if (!response.ok) {
      throw new OAuthExchangeFailedException(
        this.name,
        `Logto token endpoint returned HTTP ${response.status}.`
      )
    }

    const payload = (await response.json()) as LogtoTokenResponse
    if (payload.error || !payload.access_token) {
      throw new OAuthExchangeFailedException(
        this.name,
        payload.error_description || payload.error || 'Missing access_token in Logto response.'
      )
    }

    return payload.access_token
  }

  private async fetchUserInfo(accessToken: string): Promise<LogtoUserInfoResponse> {
    let response: Response
    try {
      response = await this.fetchImpl(`${this.normalizedEndpoint}/oidc/me`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      })
    } catch (error) {
      throw new OAuthExchangeFailedException(
        this.name,
        'Unable to reach Logto userinfo endpoint.',
        error
      )
    }

    if (!response.ok) {
      throw new OAuthExchangeFailedException(
        this.name,
        `Logto userinfo endpoint returned HTTP ${response.status}.`
      )
    }

    return (await response.json()) as LogtoUserInfoResponse
  }
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function maskPhoneNumber(phoneNumber: string | null): string | null {
  if (!phoneNumber) {
    return null
  }
  if (phoneNumber.length <= 4) {
    return phoneNumber
  }
  if (phoneNumber.length <= 7) {
    return `${phoneNumber.slice(0, 2)}****${phoneNumber.slice(-2)}`
  }
  const prefixLength = Math.max(2, phoneNumber.length - 8)
  return `${phoneNumber.slice(0, prefixLength)}****${phoneNumber.slice(-4)}`
}
