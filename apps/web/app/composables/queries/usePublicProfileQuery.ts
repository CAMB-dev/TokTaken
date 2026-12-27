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
  statusCode?: number
  status?: number
  response?: { status?: number }
  data?: { error?: { code?: string; message?: string } }
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const record = err as FetchErrorShape
  const status = record.statusCode ?? record.status ?? record.response?.status
  if (status === 404) return true
  return record.data?.error?.code === 'E_PUBLIC_PROFILE_NOT_FOUND'
}

export function usePublicProfileQuery(
  slug: MaybeRefOrGetter<string>,
  range: MaybeRefOrGetter<PublicProfileRange>
) {
  const tzOffsetMinutes = getBrowserTzOffsetMinutes()
  const normalizedSlug = computed(() => toValue(slug).trim().toLowerCase())
  const queryParams = computed<PublicProfileQueryParams>(() => ({
    range: toValue(range),
    tzOffsetMinutes,
  }))

  const query = useQuery<PublicProfileResponse>({
    queryKey: computed(() => queryKeys.publicProfile.detail(normalizedSlug.value, queryParams.value)),
    queryFn: () => publicProfileService.getPublicProfile(normalizedSlug.value, queryParams.value),
    enabled: computed(() => normalizedSlug.value.length > 0),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: (failureCount, err) => {
      if (isNotFoundError(err)) return false
      return failureCount < 1
    },
  })

  const profileData = computed(() => query.data.value ?? null)
  const isNotFound = computed(() => query.isError.value && isNotFoundError(query.error.value))
  const isInitialLoading = computed(() => query.isPending.value && !query.data.value)
  const isLoadFailed = computed(
    () => query.isError.value && !query.data.value && !isNotFound.value
  )
  const errorMessage = computed(() => {
    const err = query.error.value as FetchErrorShape | null
    return err?.data?.error?.message ?? '无法加载公开主页数据，请稍后重试。'
  })

  return {
    ...query,
    profileData,
    isNotFound,
    isInitialLoading,
    isLoadFailed,
    errorMessage,
  }
}
