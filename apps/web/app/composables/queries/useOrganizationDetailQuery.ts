import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export function useOrganizationDetailQuery(organizationId: MaybeRefOrGetter<number>) {
  const numericId = computed(() => toValue(organizationId))
  const isValidId = computed(() => Number.isInteger(numericId.value) && numericId.value > 0)

  const query = useQuery({
    queryKey: computed(() => queryKeys.organizations.detail(numericId.value)),
    queryFn: () => organizationService.fetchOrganizationDetail(numericId.value),
    enabled: isValidId,
    retry: false,
  })

  const organization = computed(() => query.data.value?.organization ?? null)
  const members = computed(() => query.data.value?.members ?? [])

  return {
    ...query,
    organization,
    members,
  }
}
