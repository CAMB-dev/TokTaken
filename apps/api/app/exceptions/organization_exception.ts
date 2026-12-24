import DomainException from '#exceptions/domain_exception'

export class OrganizationNotFoundException extends DomainException {
  constructor(organizationId?: number) {
    super(
      organizationId !== undefined
        ? `Organization #${organizationId} was not found.`
        : 'Organization was not found.',
      {
        code: 'E_ORGANIZATION_NOT_FOUND',
        status: 404,
      }
    )
  }
}

export class OrganizationSlugTakenException extends DomainException {
  constructor(slug: string) {
    super(`Organization slug "${slug}" is already taken.`, {
      code: 'E_ORGANIZATION_SLUG_TAKEN',
      status: 409,
    })
  }
}

export class OrganizationRoleForbiddenException extends DomainException {
  constructor(message = 'You do not have sufficient role permissions for this organization.') {
    super(message, {
      code: 'E_ORGANIZATION_ROLE_FORBIDDEN',
      status: 403,
    })
  }
}

export class OrganizationMemberNotFoundException extends DomainException {
  constructor(organizationId: number, userId: number) {
    super(`User #${userId} is not a member of organization #${organizationId}.`, {
      code: 'E_ORGANIZATION_MEMBER_NOT_FOUND',
      status: 404,
    })
  }
}

export class OrganizationOwnerCannotLeaveException extends DomainException {
  constructor(organizationId: number) {
    super(`The owner of organization #${organizationId} must transfer ownership before leaving.`, {
      code: 'E_ORGANIZATION_OWNER_CANNOT_LEAVE',
      status: 409,
    })
  }
}

export class OrganizationInvalidTransferException extends DomainException {
  constructor(message = 'Cannot transfer organization ownership to the current owner.') {
    super(message, {
      code: 'E_ORGANIZATION_INVALID_TRANSFER',
      status: 400,
    })
  }
}

export type OrganizationInvitationFailureReason = 'not_found' | 'expired' | 'revoked'

export class OrganizationInvitationInvalidException extends DomainException {
  constructor(reason: OrganizationInvitationFailureReason) {
    const map: Record<
      OrganizationInvitationFailureReason,
      { status: number; code: string; message: string }
    > = {
      not_found: {
        status: 404,
        code: 'E_ORGANIZATION_INVITATION_NOT_FOUND',
        message: 'Organization invitation link was not found.',
      },
      expired: {
        status: 410,
        code: 'E_ORGANIZATION_INVITATION_EXPIRED',
        message: 'Organization invitation link has expired.',
      },
      revoked: {
        status: 410,
        code: 'E_ORGANIZATION_INVITATION_REVOKED',
        message: 'Organization invitation link has been revoked.',
      },
    }

    const detail = map[reason]
    super(detail.message, {
      code: detail.code,
      status: detail.status,
    })
  }
}
