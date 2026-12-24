import type { AuthProviderDescriptor } from '@toktaken/shared'
import type { OAuthConfig } from '#config/oauth'
import { OAuthProviderNotFoundException } from '#exceptions/auth_exception'
import type { OAuthProviderContract } from '#auth/oauth/contracts/oauth_provider_contract'
import GitHubOAuthProvider from '#auth/oauth/drivers/github_oauth_provider'
import LogtoOAuthProvider from '#auth/oauth/drivers/logto_oauth_provider'

export type OAuthProviderFactory = () => OAuthProviderContract

/**
 * Registry and lifecycle manager for pluggable third-party OAuth / OIDC login providers.
 */
export default class OAuthManager {
  readonly #factories = new Map<string, OAuthProviderFactory>()
  readonly #instances = new Map<string, OAuthProviderContract>()

  constructor(private readonly config: OAuthConfig) {
    this.extend('github', () => new GitHubOAuthProvider(this.config.providers.github))
    this.extend('logto', () => new LogtoOAuthProvider(this.config.providers.logto))
  }

  get webAppUrl(): string {
    return this.config.webAppUrl
  }

  get transactionTtlSeconds(): number {
    return this.config.transactionTtlSeconds
  }

  extend(name: string, factory: OAuthProviderFactory): this {
    this.#factories.set(name, factory)
    this.#instances.delete(name)
    return this
  }

  use(providerName: string): OAuthProviderContract {
    const cached = this.#instances.get(providerName)
    if (cached) {
      return cached
    }

    const factory = this.#factories.get(providerName)
    if (!factory) {
      throw new OAuthProviderNotFoundException(providerName)
    }

    const instance = factory()
    this.#instances.set(providerName, instance)
    return instance
  }

  listProviders(): AuthProviderDescriptor[] {
    return Array.from(this.#factories.keys()).map((name) => this.use(name).toDescriptor())
  }
}
