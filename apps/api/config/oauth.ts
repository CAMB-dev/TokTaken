import env from '#start/env'

function trimTrailingSlash(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

export interface GitHubOAuthConfig {
  clientId?: string
  clientSecret?: string
  callbackUrl: string
}

export interface LogtoOAuthConfig {
  endpoint?: string
  appId?: string
  appSecret?: string
  callbackUrl: string
  scopes: string
}

export interface OAuthConfig {
  webAppUrl: string
  transactionTtlSeconds: number
  providers: {
    github: GitHubOAuthConfig
    logto: LogtoOAuthConfig
  }
}

const appUrl = trimTrailingSlash(env.get('APP_URL'))
const webAppUrl = trimTrailingSlash(env.get('WEB_APP_URL') || 'http://localhost:3000')

const oauthConfig: OAuthConfig = {
  webAppUrl,
  transactionTtlSeconds: 600,
  providers: {
    github: {
      clientId: env.get('GITHUB_CLIENT_ID')?.trim() || undefined,
      clientSecret: env.get('GITHUB_CLIENT_SECRET')?.release().trim() || undefined,
      callbackUrl:
        env.get('GITHUB_CALLBACK_URL')?.trim() || `${appUrl}/api/v1/auth/oauth/github/callback`,
    },
    logto: {
      endpoint: env.get('LOGTO_ENDPOINT')?.trim() || undefined,
      appId: env.get('LOGTO_APP_ID')?.trim() || undefined,
      appSecret: env.get('LOGTO_APP_SECRET')?.release().trim() || undefined,
      callbackUrl:
        env.get('LOGTO_CALLBACK_URL')?.trim() || `${appUrl}/api/v1/auth/oauth/logto/callback`,
      scopes: env.get('LOGTO_SCOPES')?.trim() || 'openid profile phone email',
    },
  },
}

export default oauthConfig
