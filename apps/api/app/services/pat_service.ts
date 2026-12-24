import { inject } from '@adonisjs/core'
import type {
  CreatePersonalAccessTokenRequest,
  CreatePersonalAccessTokenResponse,
  PersonalAccessTokenSummary,
} from '@toktaken/shared'
import { OrganizationAccessDeniedException } from '#exceptions/auth_exception'
import type User from '#models/user'
import OrganizationRepository from '#repositories/organization_repository'
import PersonalAccessTokenRepository from '#repositories/personal_access_token_repository'

/**
 * Service extension hook for Personal Access Token (PAT) management.
 * Supports personal and organization-scoped PAT lifecycle operations.
 */
@inject()
export default class PatService {
  constructor(
    private readonly patRepository: PersonalAccessTokenRepository,
    private readonly organizationRepository: OrganizationRepository
  ) {}

  async listForUser(user: User): Promise<PersonalAccessTokenSummary[]> {
    return this.patRepository.listForUser(user)
  }

  async createForUser(
    user: User,
    request: CreatePersonalAccessTokenRequest
  ): Promise<CreatePersonalAccessTokenResponse> {
    if (request.organizationId !== undefined && request.organizationId !== null) {
      const membership = await this.organizationRepository.findMembership(
        request.organizationId,
        user.id
      )
      if (!membership) {
        throw new OrganizationAccessDeniedException(request.organizationId)
      }
    }

    return this.patRepository.createForUser(user, request)
  }

  async revokeForUser(user: User, tokenId: number): Promise<boolean> {
    return this.patRepository.deleteForUser(user, tokenId)
  }
}
