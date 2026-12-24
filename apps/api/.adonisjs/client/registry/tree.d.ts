/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  health: {
    show: typeof routes['health.show']
  }
  auth: {
    providers: typeof routes['auth.providers']
    session: typeof routes['auth.session']
    logout: typeof routes['auth.logout']
    oauth: {
      redirect: typeof routes['auth.oauth.redirect']
      callback: typeof routes['auth.oauth.callback']
    }
  }
  account: {
    profile: typeof routes['account.profile']
  }
}
