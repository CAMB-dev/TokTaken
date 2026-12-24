/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'

router.get('/', () => {
  return {
    service: 'toktaken-api',
    status: 'ok',
  }
})

router
  .group(() => {
    router.get('health', [controllers.Health, 'show']).as('health.show')

    router
      .group(() => {
        router.get('providers', [controllers.Auth, 'providers']).as('providers')
        router.get('session', [controllers.Auth, 'session']).use(middleware.scope()).as('session')
        router.post('logout', [controllers.Auth, 'logout']).as('logout')

        router
          .group(() => {
            router.get(':provider/redirect', [controllers.Oauth, 'redirect']).as('redirect')
            router.get(':provider/callback', [controllers.Oauth, 'callback']).as('callback')
          })
          .prefix('oauth')
          .as('oauth')
      })
      .prefix('auth')
      .as('auth')

    router
      .group(() => {
        router.get('profile', [controllers.Profile, 'show']).as('profile')
      })
      .prefix('account')
      .as('account')
      .use([middleware.auth({ guards: ['web', 'api'] }), middleware.scope()])
  })
  .prefix('/api/v1')
