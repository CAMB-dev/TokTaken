import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Captures the optional `x-toktaken-scope` header for personal/organization
 * scoped API endpoints and attaches it onto the HttpContext.
 */
export default class ScopeContextMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const rawHeader = ctx.request.header('x-toktaken-scope')
    ctx.requestedScope = rawHeader?.trim() || null
    return next()
  }
}

declare module '@adonisjs/core/http' {
  export interface HttpContext {
    requestedScope?: string | null
  }
}
