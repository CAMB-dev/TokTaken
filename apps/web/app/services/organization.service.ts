import type {
  AcceptOrganizationInvitationResponse,
  ApiSuccessResponse,
  CreateOrganizationRequest,
  CreateOrganizationResponse,
  LeaveOrganizationResponse,
  OrganizationDetailResponse,
  OrganizationInvitationPreviewResponse,
  OrganizationInviteLinkResponse,
  OrganizationListResponse,
  RemoveOrganizationMemberResponse,
  TransferOrganizationOwnershipRequest,
  TransferOrganizationOwnershipResponse,
  UpdateOrganizationMemberRoleRequest,
  UpdateOrganizationMemberRoleResponse,
} from '@toktaken/shared'
import { useApiClient } from '~/lib/api-client'

/**
 * Pure HTTP transport adapter for organization & invitation endpoints.
 * UI components MUST NOT call services directly; consume via query/mutation composables.
 */
export const organizationService = {
  async listOrganizations(): Promise<OrganizationListResponse> {
    const client = useApiClient()
    const response =
      await client<ApiSuccessResponse<OrganizationListResponse>>('/api/v1/organizations')
    return response.data
  },

  async createOrganization(
    payload: CreateOrganizationRequest
  ): Promise<CreateOrganizationResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<CreateOrganizationResponse>>(
      '/api/v1/organizations',
      {
        method: 'POST',
        body: payload,
      }
    )
    return response.data
  },

  async fetchOrganizationDetail(id: number): Promise<OrganizationDetailResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<OrganizationDetailResponse>>(
      `/api/v1/organizations/${id}`
    )
    return response.data
  },

  async fetchInviteLink(id: number): Promise<OrganizationInviteLinkResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<OrganizationInviteLinkResponse>>(
      `/api/v1/organizations/${id}/invite-link`
    )
    return response.data
  },

  async resetInviteLink(id: number): Promise<OrganizationInviteLinkResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<OrganizationInviteLinkResponse>>(
      `/api/v1/organizations/${id}/invite-link/reset`,
      {
        method: 'POST',
      }
    )
    return response.data
  },

  async updateMemberRole(
    id: number,
    userId: number,
    payload: UpdateOrganizationMemberRoleRequest
  ): Promise<UpdateOrganizationMemberRoleResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<UpdateOrganizationMemberRoleResponse>>(
      `/api/v1/organizations/${id}/members/${userId}`,
      {
        method: 'PATCH',
        body: payload,
      }
    )
    return response.data
  },

  async removeMember(id: number, userId: number): Promise<RemoveOrganizationMemberResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<RemoveOrganizationMemberResponse>>(
      `/api/v1/organizations/${id}/members/${userId}`,
      {
        method: 'DELETE',
      }
    )
    return response.data
  },

  async transferOwnership(
    id: number,
    payload: TransferOrganizationOwnershipRequest
  ): Promise<TransferOrganizationOwnershipResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<TransferOrganizationOwnershipResponse>>(
      `/api/v1/organizations/${id}/transfer-ownership`,
      {
        method: 'POST',
        body: payload,
      }
    )
    return response.data
  },

  async leaveOrganization(id: number): Promise<LeaveOrganizationResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<LeaveOrganizationResponse>>(
      `/api/v1/organizations/${id}/leave`,
      {
        method: 'POST',
      }
    )
    return response.data
  },

  async fetchInvitationPreview(token: string): Promise<OrganizationInvitationPreviewResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<OrganizationInvitationPreviewResponse>>(
      `/api/v1/invitations/${encodeURIComponent(token)}`
    )
    return response.data
  },

  async acceptInvitation(token: string): Promise<AcceptOrganizationInvitationResponse> {
    const client = useApiClient()
    const response = await client<ApiSuccessResponse<AcceptOrganizationInvitationResponse>>(
      `/api/v1/invitations/${encodeURIComponent(token)}/accept`,
      {
        method: 'POST',
      }
    )
    return response.data
  },
}
