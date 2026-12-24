import type { OrganizationInviteLinkResponse } from '@toktaken/shared'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export function useResetInviteLinkMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (organizationId: number) => organizationService.resetInviteLink(organizationId),
    onSuccess: async (data, organizationId) => {
      queryClient.setQueryData<OrganizationInviteLinkResponse>(
        queryKeys.organizations.inviteLink(organizationId),
        data
      )
      await queryClient.invalidateQueries({
        queryKey: queryKeys.organizations.inviteLink(organizationId),
      })
    },
  })
}
