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

export class DeviceAuthSessionInvalidException extends DomainException {
  constructor(
    reason: 'not_found' | 'expired' | 'denied' | 'already_approved' | 'already_exchanged'
  ) {
    const map: Record<typeof reason, { code: string; status: number; message: string }> = {
      not_found: {
        code: 'E_DEVICE_AUTH_SESSION_NOT_FOUND',
        status: 404,
        message: 'Device authorization session was not found.',
      },
      expired: {
        code: 'E_DEVICE_AUTH_SESSION_EXPIRED',
        status: 410,
        message: 'Device authorization session has expired. Please start a new authorization.',
      },
      denied: {
        code: 'E_DEVICE_AUTH_SESSION_DENIED',
        status: 409,
        message: 'Device authorization session was denied.',
      },
      already_approved: {
        code: 'E_DEVICE_AUTH_SESSION_ALREADY_APPROVED',
        status: 409,
        message: 'Device authorization session has already been approved.',
      },
      already_exchanged: {
        code: 'E_DEVICE_AUTH_SESSION_ALREADY_EXCHANGED',
        status: 409,
        message: 'Device authorization code has already been exchanged.',
      },
    }

    const detail = map[reason]
    super(detail.message, {
      code: detail.code,
      status: detail.status,
    })
  }
}

export class DeviceAuthExchangeInvalidException extends DomainException {
  constructor(
    reason: 'not_approved' | 'code_expired' | 'invalid_credentials' | 'too_many_attempts'
  ) {
    const map: Record<typeof reason, { code: string; status: number; message: string }> = {
      not_approved: {
        code: 'E_DEVICE_AUTH_NOT_APPROVED',
        status: 409,
        message: 'Authorization has not been approved yet. Please approve in the browser first.',
      },
      code_expired: {
        code: 'E_DEVICE_AUTH_CODE_EXPIRED',
        status: 410,
        message: 'Authorization code has expired. Please start a new authorization.',
      },
      invalid_credentials: {
        code: 'E_DEVICE_AUTH_CODE_INVALID',
        status: 400,
        message: 'Invalid authorization code or verifier.',
      },
      too_many_attempts: {
        code: 'E_DEVICE_AUTH_TOO_MANY_ATTEMPTS',
        status: 429,
        message: 'Too many failed exchange attempts. Please start a new authorization.',
      },
    }

    const detail = map[reason]
    super(detail.message, {
      code: detail.code,
      status: detail.status,
    })
  }
}
