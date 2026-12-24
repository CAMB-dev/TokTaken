import DomainException from '#exceptions/domain_exception'

export class TelemetryDriverNotFoundException extends DomainException {
  constructor(driverName: string) {
    super(`Telemetry store driver "${driverName}" is not registered.`, {
      code: 'E_TELEMETRY_DRIVER_NOT_FOUND',
      status: 500,
    })
  }
}

export class TelemetryDriverNotImplementedException extends DomainException {
  constructor(driverName: string, operation: string) {
    super(
      `Telemetry store driver "${driverName}" has not implemented operation "${operation}" yet.`,
      {
        code: 'E_TELEMETRY_DRIVER_NOT_IMPLEMENTED',
        status: 501,
      }
    )
  }
}

export class TelemetryPayloadValidationException extends DomainException {
  constructor(message: string) {
    super(message, {
      code: 'E_INVALID_TELEMETRY_PAYLOAD',
      status: 422,
    })
  }
}
