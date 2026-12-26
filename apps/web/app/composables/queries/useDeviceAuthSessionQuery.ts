import type { MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { deviceAuthService } from '~/services/device-auth.service'

export function useDeviceAuthSessionQuery(token: MaybeRefOrGetter<string>) {
  const normalizedToken = computed(() => toValue(token).trim())

  return useQuery({
    queryKey: computed(() => queryKeys.deviceAuth.preview(normalizedToken.value)),
    queryFn: () => deviceAuthService.fetchSessionPreview(normalizedToken.value),
    enabled: computed(() => normalizedToken.value.length > 0),
    retry: false,
  })
}
