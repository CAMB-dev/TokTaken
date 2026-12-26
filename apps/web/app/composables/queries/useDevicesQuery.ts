import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { deviceService } from '~/services/device.service'

export function useDevicesQuery(organizationId: MaybeRefOrGetter<number | null | undefined>) {
  const normalizedOrgId = computed(() => {
    const value = toValue(organizationId)
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null
  })

  const scopeKey = computed(() =>
    normalizedOrgId.value ? `org:${normalizedOrgId.value}` : 'personal'
  )

  const query = useQuery({
    queryKey: computed(() => queryKeys.devices.list(scopeKey.value)),
    queryFn: () =>
      deviceService.listDevices({
        organizationId: normalizedOrgId.value,
      }),
    staleTime: 30_000,
    retry: 1,
  })

  const devices = computed(() => query.data.value?.devices ?? [])
  const activeCount = computed(
    () => devices.value.filter((device) => device.status === 'active').length
  )
  const revokedCount = computed(
    () => devices.value.filter((device) => device.status === 'revoked').length
  )

  return {
    ...query,
    devices,
    activeCount,
    revokedCount,
    isInitialLoading: computed(() => query.isPending.value && !query.data.value),
    isLoadFailed: computed(() => query.isError.value && !query.data.value),
  }
}
