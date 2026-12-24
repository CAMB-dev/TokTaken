import type { ApplicationService } from '@adonisjs/core/types'
import oauthConfig from '#config/oauth'
import OAuthManager from '#auth/oauth/oauth_manager'

/**
 * Binds the pluggable OAuthManager singleton into the AdonisJS IoC container.
 */
export default class OAuthProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.singleton(OAuthManager, () => {
      return new OAuthManager(oauthConfig)
    })
  }
}
