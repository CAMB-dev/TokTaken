import DomainException from '#exceptions/domain_exception'

export class DeviceNotFoundException extends DomainException {
  constructor(deviceId: string) {
    super(`Device "${deviceId}" was not found.`, {
      code: 'E_DEVICE_NOT_FOUND',
      status: 404,
    })
  }
}

export class DeviceAccessDeniedException extends DomainException {
  constructor(deviceId: string) {
    super(`You do not have permission to access device "${deviceId}".`, {
      code: 'E_DEVICE_ACCESS_DENIED',
      status: 403,
    })
  }
}

export class DeviceAlreadyRevokedException extends DomainException {
  constructor(deviceId: string) {
    super(`Device "${deviceId}" has already been revoked.`, {
      code: 'E_DEVICE_ALREADY_REVOKED',
      status: 409,
    })
  }
}

export class InvalidDeviceKeyException extends DomainException {
  constructor(message = 'Invalid or revoked device key.') {
    super(message, {
      code: 'E_INVALID_DEVICE_KEY',
      status: 401,
    })
  }
}
