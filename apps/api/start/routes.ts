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
            router
              .post(':provider/callback', [controllers.Oauth, 'callback'])
              .use(middleware.scope())
              .as('callback')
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
      .use([middleware.auth({ guards: ['web'] }), middleware.scope()])

    router
      .group(() => {
        router.get('/', [controllers.Devices, 'index']).as('index')
        router.post('/', [controllers.Devices, 'store']).as('store')
        router.get(':id', [controllers.Devices, 'show']).as('show')
        router.patch(':id', [controllers.Devices, 'update']).as('update')
        router.post(':id/rotate-key', [controllers.Devices, 'rotateKey']).as('rotateKey')
        router.post(':id/revoke', [controllers.Devices, 'revoke']).as('revoke')
        router.delete(':id', [controllers.Devices, 'destroy']).as('destroy')
      })
      .prefix('devices')
      .as('devices')
      .use(middleware.auth({ guards: ['web'] }))

    router
      .group(() => {
        router.post('turns', [controllers.TelemetryIngest, 'storeTurn']).as('turns.store')
      })
      .prefix('ingest')
      .as('ingest')
      .use(middleware.deviceAuth())
  })
  .prefix('/api/v1')
