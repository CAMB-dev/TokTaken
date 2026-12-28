import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { deviceService } from '~/services/device.service'

export function useCliVersionQuery() {
  const query = useQuery({
    queryKey: queryKeys.devices.cliVersion(),
    queryFn: () => deviceService.getCliVersion(),
    staleTime: 10 * 60_000,
    retry: false,
  })

  const latestCliVersion = computed(() => query.data.value?.latestVersion ?? null)

  return {
    ...query,
    latestCliVersion,
  }
}
