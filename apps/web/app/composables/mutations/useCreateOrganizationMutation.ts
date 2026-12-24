import type { CreateOrganizationRequest } from '@toktaken/shared'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export function useCreateOrganizationMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateOrganizationRequest) =>
      organizationService.createOrganization(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() }),
      ])
    },
  })
}
