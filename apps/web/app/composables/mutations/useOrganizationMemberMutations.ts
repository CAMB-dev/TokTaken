import type {
  OrganizationMemberRoleUpdate,
  TransferOrganizationOwnershipRequest,
} from '@toktaken/shared'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export interface UpdateMemberRoleVariables {
  organizationId: number
  userId: number
  role: OrganizationMemberRoleUpdate
}

export interface RemoveMemberVariables {
  organizationId: number
  userId: number
}

export interface TransferOwnershipVariables {
  organizationId: number
  payload: TransferOrganizationOwnershipRequest
}

export function useUpdateMemberRoleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ organizationId, userId, role }: UpdateMemberRoleVariables) =>
      organizationService.updateMemberRole(organizationId, userId, { role }),
    onSuccess: async (_, { organizationId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.detail(organizationId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.list() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() }),
      ])
    },
  })
}

export function useRemoveMemberMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ organizationId, userId }: RemoveMemberVariables) =>
      organizationService.removeMember(organizationId, userId),
    onSuccess: async (_, { organizationId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.detail(organizationId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.list() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() }),
      ])
    },
  })
}

export function useTransferOwnershipMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ organizationId, payload }: TransferOwnershipVariables) =>
      organizationService.transferOwnership(organizationId, payload),
    onSuccess: async (_, { organizationId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.detail(organizationId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() }),
      ])
    },
  })
}

export function useLeaveOrganizationMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (organizationId: number) => organizationService.leaveOrganization(organizationId),
    onSuccess: async (_, organizationId) => {
      queryClient.removeQueries({ queryKey: queryKeys.organizations.detail(organizationId) })
      queryClient.removeQueries({ queryKey: queryKeys.organizations.inviteLink(organizationId) })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() }),
      ])
    },
  })
}
