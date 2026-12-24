import { useQuery } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { healthService } from '~/services/health.service'

export function useHealthQuery() {
  return useQuery({
    queryKey: queryKeys.health.status(),
    queryFn: () => healthService.fetchStatus(),
    refetchInterval: 30_000,
    retry: false,
  })
}
