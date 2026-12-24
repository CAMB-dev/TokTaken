import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export function useInvitationPreviewQuery(token: MaybeRefOrGetter<string>) {
  const normalizedToken = computed(() => toValue(token).trim())

  return useQuery({
    queryKey: computed(() => queryKeys.invitations.preview(normalizedToken.value)),
    queryFn: () => organizationService.fetchInvitationPreview(normalizedToken.value),
    enabled: computed(() => normalizedToken.value.length > 0),
    retry: false,
  })
}
