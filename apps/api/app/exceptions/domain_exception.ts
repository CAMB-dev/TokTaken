import { Exception } from '@adonisjs/core/exceptions'

/**
 * Base class for application/domain exceptions carrying a stable machine-readable code.
 */
export default class DomainException extends Exception {
  constructor(
    message: string,
    options: {
      code: string
      status?: number
      cause?: unknown
    }
  ) {
    super(message, {
      code: options.code,
      status: options.status ?? 400,
      cause: options.cause,
    })
  }
}
