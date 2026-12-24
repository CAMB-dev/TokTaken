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
  devices: {
    index: typeof routes['devices.index']
    store: typeof routes['devices.store']
    show: typeof routes['devices.show']
    update: typeof routes['devices.update']
    rotateKey: typeof routes['devices.rotateKey']
    revoke: typeof routes['devices.revoke']
    destroy: typeof routes['devices.destroy']
  }
  ingest: {
    turns: {
      store: typeof routes['ingest.turns.store']
    }
  }
}
