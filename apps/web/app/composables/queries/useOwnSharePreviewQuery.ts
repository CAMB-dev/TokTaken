import type {
  PublicProfileQueryParams,
  PublicProfileRange,
  PublicProfileResponse,
} from '@toktaken/shared'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { queryKeys } from '~/lib/query-keys'
import { getBrowserTzOffsetMinutes } from '~/lib/telemetry-format'
import { publicProfileService } from '~/services/public-profile.service'

interface FetchErrorShape {
  data?: { error?: { message?: string } }
}

export function useOwnSharePreviewQuery(
  range: MaybeRefOrGetter<PublicProfileRange>,
  enabled: MaybeRefOrGetter<boolean>
) {
  const tzOffsetMinutes = getBrowserTzOffsetMinutes()
  const queryParams = computed<PublicProfileQueryParams>(() => ({
    range: toValue(range),
    tzOffsetMinutes,
  }))

  const query = useQuery<PublicProfileResponse>({
    queryKey: computed(() => queryKeys.publicProfile.ownPreview(queryParams.value)),
    queryFn: () => publicProfileService.fetchOwnSharePreview(queryParams.value),
    enabled: computed(() => Boolean(toValue(enabled))),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  })

  const previewData = computed(() => query.data.value ?? null)
  const isLoadFailed = computed(() => query.isError.value && !query.data.value)
  const errorMessage = computed(() => {
    const err = query.error.value as FetchErrorShape | null
    return err?.data?.error?.message ?? '无法加载分享图数据，请稍后重试。'
  })

  return {
    ...query,
    previewData,
    isLoadFailed,
    errorMessage,
  }
}
