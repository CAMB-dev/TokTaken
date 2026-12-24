import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { organizationService } from '~/services/organization.service'

export function useOrganizationsQuery() {
  const query = useQuery({
    queryKey: queryKeys.organizations.list(),
    queryFn: () => organizationService.listOrganizations(),
  })

  const organizations = computed(() => query.data.value?.organizations ?? [])

  return {
    ...query,
    organizations,
  }
}
