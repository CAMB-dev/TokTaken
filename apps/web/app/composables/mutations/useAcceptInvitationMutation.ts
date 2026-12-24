import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export function useAcceptInvitationMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (token: string) => organizationService.acceptInvitation(token),
    onSuccess: async (_, token) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.invitations.preview(token) }),
      ])
    },
  })
}
