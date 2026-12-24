import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export function useOrganizationInviteLinkQuery(
  organizationId: MaybeRefOrGetter<number>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const numericId = computed(() => toValue(organizationId))
  const canQuery = computed(
    () => Boolean(toValue(enabled)) && Number.isInteger(numericId.value) && numericId.value > 0
  )

  return useQuery({
    queryKey: computed(() => queryKeys.organizations.inviteLink(numericId.value)),
    queryFn: () => organizationService.fetchInviteLink(numericId.value),
    enabled: canQuery,
    retry: false,
  })
}
