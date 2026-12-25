import type {
  PersonalAnalyticsQueryParams,
  TelemetryRangePreset,
  TelemetryRequestType,
} from '@toktaken/shared'
import type { AnalyticsBucketOption } from '~/lib/telemetry-format'
import { computed } from 'vue'
import { defaultBucketForRange } from '~/lib/telemetry-format'

export type AnalyticsFilterKey = 'deviceId' | 'harness' | 'model' | 'requestType'

export const RANGE_OPTIONS: ReadonlyArray<{ value: TelemetryRangePreset; label: string }> = [
  { value: '24h', label: '近 24 小时' },
  { value: '7d', label: '近 7 天' },
  { value: '30d', label: '近 30 天' },
]

export const BUCKET_OPTIONS: ReadonlyArray<{ value: AnalyticsBucketOption; label: string }> = [
  { value: '1h', label: '按小时' },
  { value: '6h', label: '按 6 小时' },
  { value: '1d', label: '按天' },
]

const REQUEST_TYPES: readonly string[] = ['main', 'subagent', 'compact', 'other']
const DEFAULT_RANGE: TelemetryRangePreset = '7d'

/** Token 统计页的筛选状态。URL 查询参数是唯一来源，链接可分享、刷新不丢。 */
export function useAnalyticsFilters() {
  const route = useRoute()
  const router = useRouter()

  function read(key: string): string | undefined {
    const value = route.query[key]
    return typeof value === 'string' && value.length > 0 ? value : undefined
  }

  function write(patch: Record<string, string | undefined>) {
    return router.replace({ query: { ...route.query, ...patch } })
  }

  const range = computed<TelemetryRangePreset>({
    get: () => RANGE_OPTIONS.find((option) => option.value === read('range'))?.value ?? DEFAULT_RANGE,
    // 切换时间范围时粒度回到该范围的默认值
    set: (value) => write({ range: value === DEFAULT_RANGE ? undefined : value, bucket: undefined }),
  })

  const bucket = computed<AnalyticsBucketOption>({
    get: () =>
      BUCKET_OPTIONS.find((option) => option.value === read('bucket'))?.value ??
      defaultBucketForRange(range.value),
    set: (value) =>
      write({ bucket: value === defaultBucketForRange(range.value) ? undefined : value }),
  })

  const filters = computed(() => {
    const requestType = read('requestType')
    return {
      deviceId: read('deviceId'),
      harness: read('harness'),
      model: read('model'),
      requestType: REQUEST_TYPES.includes(requestType ?? '')
        ? (requestType as TelemetryRequestType)
        : undefined,
    }
  })

  const queryParams = computed<PersonalAnalyticsQueryParams>(() => ({
    range: range.value,
    bucket: bucket.value,
    ...filters.value,
  }))

  function setFilter(key: AnalyticsFilterKey, value: string | undefined) {
    return write({ [key]: value })
  }

  function toggleFilter(key: AnalyticsFilterKey, value: string) {
    return setFilter(key, filters.value[key] === value ? undefined : value)
  }

  function resetFilters() {
    return write({ deviceId: undefined, harness: undefined, model: undefined, requestType: undefined })
  }

  return { range, bucket, filters, queryParams, setFilter, toggleFilter, resetFilters }
}
