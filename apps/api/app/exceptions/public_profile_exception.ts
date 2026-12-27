import DomainException from '#exceptions/domain_exception'

export class PublicProfileNotFoundException extends DomainException {
  constructor(slug?: string) {
    super(slug ? `Public profile "${slug}" was not found.` : 'Public profile was not found.', {
      code: 'E_PUBLIC_PROFILE_NOT_FOUND',
      status: 404,
    })
  }
}
