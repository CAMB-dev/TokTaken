/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'health.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/health',
    tokens: [[0,"api"],[0,"v1"],[0,"health"]],
    types: placeholder as Registry['health.show']['types'],
  },
  'auth.providers': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/auth/providers',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"providers"]],
    types: placeholder as Registry['auth.providers']['types'],
  },
  'auth.session': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/auth/session',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"session"]],
    types: placeholder as Registry['auth.session']['types'],
  },
  'auth.logout': {
    methods: ["POST"],
    pattern: '/api/v1/auth/logout',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"logout"]],
    types: placeholder as Registry['auth.logout']['types'],
  },
  'auth.oauth.redirect': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/auth/oauth/:provider/redirect',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"oauth"],[1,"provider"],[0,"redirect"]],
    types: placeholder as Registry['auth.oauth.redirect']['types'],
  },
  'auth.oauth.callback': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/auth/oauth/:provider/callback',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"oauth"],[1,"provider"],[0,"callback"]],
    types: placeholder as Registry['auth.oauth.callback']['types'],
  },
  'account.profile': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/account/profile',
    tokens: [[0,"api"],[0,"v1"],[0,"account"],[0,"profile"]],
    types: placeholder as Registry['account.profile']['types'],
  },
  'devices.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/devices',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"]],
    types: placeholder as Registry['devices.index']['types'],
  },
  'devices.store': {
    methods: ["POST"],
    pattern: '/api/v1/devices',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"]],
    types: placeholder as Registry['devices.store']['types'],
  },
  'devices.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/devices/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"]],
    types: placeholder as Registry['devices.show']['types'],
  },
  'devices.update': {
    methods: ["PATCH"],
    pattern: '/api/v1/devices/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"]],
    types: placeholder as Registry['devices.update']['types'],
  },
  'devices.rotateKey': {
    methods: ["POST"],
    pattern: '/api/v1/devices/:id/rotate-key',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"],[0,"rotate-key"]],
    types: placeholder as Registry['devices.rotateKey']['types'],
  },
  'devices.revoke': {
    methods: ["POST"],
    pattern: '/api/v1/devices/:id/revoke',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"],[0,"revoke"]],
    types: placeholder as Registry['devices.revoke']['types'],
  },
  'devices.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/devices/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"devices"],[1,"id"]],
    types: placeholder as Registry['devices.destroy']['types'],
  },
  'ingest.turns.store': {
    methods: ["POST"],
    pattern: '/api/v1/ingest/turns',
    tokens: [[0,"api"],[0,"v1"],[0,"ingest"],[0,"turns"]],
    types: placeholder as Registry['ingest.turns.store']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
