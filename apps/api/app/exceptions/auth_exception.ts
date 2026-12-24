import DomainException from '#exceptions/domain_exception'

export class OAuthProviderNotFoundException extends DomainException {
  constructor(providerName: string) {
    super(`OAuth provider "${providerName}" is not supported.`, {
      code: 'E_OAUTH_PROVIDER_NOT_FOUND',
      status: 404,
    })
  }
}

export class OAuthProviderNotConfiguredException extends DomainException {
  constructor(providerName: string) {
    super(`OAuth provider "${providerName}" is not configured on this server.`, {
      code: 'E_OAUTH_PROVIDER_NOT_CONFIGURED',
      status: 503,
    })
  }
}

export class OAuthStateMismatchException extends DomainException {
  constructor(providerName: string, message?: string) {
    super(
      message ??
        `OAuth state verification failed for provider "${providerName}". Please try again.`,
      {
        code: 'E_OAUTH_STATE_MISMATCH',
        status: 400,
      }
    )
  }
}

export class OAuthExchangeFailedException extends DomainException {
  constructor(providerName: string, detail?: string, cause?: unknown) {
    super(
      detail
        ? `OAuth authentication with "${providerName}" failed: ${detail}`
        : `OAuth authentication with "${providerName}" failed.`,
      {
        code: 'E_OAUTH_EXCHANGE_FAILED',
        status: 502,
        cause,
      }
    )
  }
}

export class OrganizationAccessDeniedException extends DomainException {
  constructor(organizationId: number) {
    super(`You do not have access to organization #${organizationId}.`, {
      code: 'E_ORGANIZATION_ACCESS_DENIED',
      status: 403,
    })
  }
}
