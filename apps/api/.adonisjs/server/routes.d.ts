import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'health.show': { paramsTuple?: []; params?: {} }
    'auth.providers': { paramsTuple?: []; params?: {} }
    'auth.session': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'auth.oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'account.profile': { paramsTuple?: []; params?: {} }
    'devices.index': { paramsTuple?: []; params?: {} }
    'devices.store': { paramsTuple?: []; params?: {} }
    'devices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.rotateKey': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.revoke': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'ingest.turns.store': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'health.show': { paramsTuple?: []; params?: {} }
    'auth.providers': { paramsTuple?: []; params?: {} }
    'auth.session': { paramsTuple?: []; params?: {} }
    'auth.oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'account.profile': { paramsTuple?: []; params?: {} }
    'devices.index': { paramsTuple?: []; params?: {} }
    'devices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  HEAD: {
    'health.show': { paramsTuple?: []; params?: {} }
    'auth.providers': { paramsTuple?: []; params?: {} }
    'auth.session': { paramsTuple?: []; params?: {} }
    'auth.oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'account.profile': { paramsTuple?: []; params?: {} }
    'devices.index': { paramsTuple?: []; params?: {} }
    'devices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  POST: {
    'auth.logout': { paramsTuple?: []; params?: {} }
    'devices.store': { paramsTuple?: []; params?: {} }
    'devices.rotateKey': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'devices.revoke': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'ingest.turns.store': { paramsTuple?: []; params?: {} }
  }
  PATCH: {
    'devices.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'devices.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}