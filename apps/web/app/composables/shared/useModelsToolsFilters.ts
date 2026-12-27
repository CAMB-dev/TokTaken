import type { OverviewTrendRange } from '@toktaken/shared'
import type { ComputedRef } from 'vue'
import type { MenuSelectOption } from '~/components/common/MenuSelect.vue'
import { computed } from 'vue'
import { parseOverviewTrendRange } from '~/lib/models-tools'

const ALL_VALUE = '__all__'

export function useModelsToolsFilters(
  availableHarnesses: ComputedRef<string[]>,
  availableModels: ComputedRef<string[]>
) {
  const route = useRoute()
  const router = useRouter()

  const range = computed<OverviewTrendRange>(() =>
    parseOverviewTrendRange(route.query.range, 'last_7d')
  )

  const selectedHarness = computed<string | null>(() => {
    const val = route.query.harness
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null
  })

  const selectedModel = computed<string | null>(() => {
    const val = route.query.model
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null
  })

  const hasActiveFilter = computed(() => Boolean(selectedHarness.value || selectedModel.value))

  function updateQuery(patch: {
    range?: OverviewTrendRange
    harness?: string | null
    model?: string | null
  }) {
    const nextRange = patch.range ?? range.value
    const nextHarness = patch.harness !== undefined ? patch.harness : selectedHarness.value
    const nextModel = patch.model !== undefined ? patch.model : selectedModel.value

    const query: Record<string, string> = {}
    if (nextRange !== 'last_7d') query.range = nextRange
    if (nextHarness) query.harness = nextHarness
    if (nextModel) query.model = nextModel
    void router.replace({ query })
  }

  const harnessSelectModel = computed<string>({
    get: () => selectedHarness.value ?? ALL_VALUE,
    set: (value) => updateQuery({ harness: value === ALL_VALUE ? null : value }),
  })

  const modelSelectModel = computed<string>({
    get: () => selectedModel.value ?? ALL_VALUE,
    set: (value) => updateQuery({ model: value === ALL_VALUE ? null : value }),
  })

  const harnessOptions = computed<MenuSelectOption<string>[]>(() => {
    const list = availableHarnesses.value
    const items =
      selectedHarness.value && !list.includes(selectedHarness.value)
        ? [selectedHarness.value, ...list]
        : list
    return [
      { value: ALL_VALUE, label: '全部 Harness' },
      ...items.map((h) => ({ value: h, label: h })),
    ]
  })

  const modelOptions = computed<MenuSelectOption<string>[]>(() => {
    const list = availableModels.value
    const items =
      selectedModel.value && !list.includes(selectedModel.value)
        ? [selectedModel.value, ...list]
        : list
    return [{ value: ALL_VALUE, label: '全部模型' }, ...items.map((m) => ({ value: m, label: m }))]
  })

  function toggleHarness(harness: string) {
    updateQuery({ harness: selectedHarness.value === harness ? null : harness })
  }

  function toggleModel(model: string) {
    updateQuery({ model: selectedModel.value === model ? null : model })
  }

  function toggleHarnessModel(harness: string, model: string) {
    if (selectedHarness.value === harness && selectedModel.value === model) {
      updateQuery({ harness: null, model: null })
      return
    }
    updateQuery({ harness, model })
  }

  function resetFilters() {
    updateQuery({ harness: null, model: null })
  }

  return {
    range,
    selectedHarness,
    selectedModel,
    hasActiveFilter,
    harnessSelectModel,
    modelSelectModel,
    harnessOptions,
    modelOptions,
    updateQuery,
    toggleHarness,
    toggleModel,
    toggleHarnessModel,
    resetFilters,
  }
}
