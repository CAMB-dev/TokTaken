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
  }
  GET: {
    'health.show': { paramsTuple?: []; params?: {} }
    'auth.providers': { paramsTuple?: []; params?: {} }
    'auth.session': { paramsTuple?: []; params?: {} }
    'auth.oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'account.profile': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'health.show': { paramsTuple?: []; params?: {} }
    'auth.providers': { paramsTuple?: []; params?: {} }
    'auth.session': { paramsTuple?: []; params?: {} }
    'auth.oauth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.oauth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'account.profile': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'auth.logout': { paramsTuple?: []; params?: {} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}