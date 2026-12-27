<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { usePersonalModelsToolsQuery } from '~/composables/queries/usePersonalModelsToolsQuery'
import { useModelsToolsFilters } from '~/composables/shared/useModelsToolsFilters'
import { getTrendRangeMeta, OVERVIEW_TREND_RANGE_GROUPS } from '~/lib/overview-charts'
import { formatUtcOffset } from '~/lib/telemetry-format'

const availableHarnessesRef = ref<string[]>([])
const availableModelsRef = ref<string[]>([])

const {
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
} = useModelsToolsFilters(
  computed(() => availableHarnessesRef.value),
  computed(() => availableModelsRef.value)
)

const {
  data,
  isFetching,
  isPlaceholderData,
  isInitialLoading,
  isLoadFailed,
  isRefreshFailed,
  errorMessage,
  refetch,
} = usePersonalModelsToolsQuery({
  range,
  harness: () => selectedHarness.value ?? undefined,
  model: () => selectedModel.value ?? undefined,
})

watchEffect(() => {
  if (!data.value) return
  availableHarnessesRef.value = data.value.filterOptions.harnesses
  availableModelsRef.value = data.value.filterOptions.models
})

const isEmpty = computed(
  () =>
    Boolean(data.value) &&
    (data.value?.summary.requestCount ?? 0) === 0 &&
    !hasActiveFilter.value
)

const rangeLabel = computed(() => getTrendRangeMeta(range.value).label)
</script>

<template>
  <div>
    <PageHeader
      title="模型与工具"
      :description="`个人模型、Harness 与推理强度效率对比 · ${rangeLabel} · ${formatUtcOffset()}`"
    >
      <template #actions>
        <MenuSelect
          v-if="harnessOptions.length > 2 || selectedHarness"
          v-model="harnessSelectModel"
          label="按 Harness 筛选"
          :options="harnessOptions"
        />
        <MenuSelect
          v-if="modelOptions.length > 2 || selectedModel"
          v-model="modelSelectModel"
          label="按模型筛选"
          :options="modelOptions"
        />
        <MenuSelect
          :model-value="range"
          label="统计周期"
          :groups="OVERVIEW_TREND_RANGE_GROUPS"
          @update:model-value="updateQuery({ range: $event })"
        />
        <button
          type="button"
          class="ds-btn ds-btn--icon"
          aria-label="刷新"
          title="刷新"
          :disabled="isFetching"
          @click="refetch()"
        >
          <SpinnerIcon v-if="isFetching" :size="24" />
          <GoogleIcon v-else name="refresh" :size="24" />
        </button>
      </template>
    </PageHeader>

    <ModelsToolsSkeleton v-if="isInitialLoading" />
    <AnalyticsLoadError v-else-if="isLoadFailed" :message="errorMessage" @retry="refetch()" />

    <section v-else-if="isEmpty" class="ds-card ds-card--pad flex min-h-[320px] flex-col">
      <EmptyState
        icon="widgets"
        :title="`${rangeLabel}暂无模型与工具记录`"
        description="当前时间段内还没有上报数据。你可以切换更长的时间范围，或前往设备与密钥页接入你的 Agent Harness。"
      >
        <button
          v-if="range !== 'last_30d'"
          type="button"
          class="ds-btn ds-btn--tonal"
          @click="updateQuery({ range: 'last_30d' })"
        >
          查看近 30 天
        </button>
        <NuxtLink to="/devices" class="ds-btn ds-btn--filled">
          <span>接入设备</span>
        </NuxtLink>
      </EmptyState>
    </section>

    <div v-else-if="data" class="space-y-5">
      <ModelsToolsActiveFilters
        :selected-harness="selectedHarness"
        :selected-model="selectedModel"
        @clear-harness="selectedHarness && toggleHarness(selectedHarness)"
        @clear-model="selectedModel && toggleModel(selectedModel)"
        @reset="resetFilters"
      />

      <InlineAlert v-if="isRefreshFailed" title="刷新失败，当前显示的是上次的数据">
        {{ errorMessage }}
      </InlineAlert>

      <div :class="['space-y-5 transition-opacity', isPlaceholderData && 'opacity-65']">
        <ModelsToolsSpotlightGrid
          :summary="data.summary"
          :top-model="data.topModel"
          :top-harness="data.topHarness"
        />

        <div class="grid items-stretch gap-5 @min-[1100px]/page:grid-cols-12">
          <ModelEfficiencyCompareCard
            class="@min-[1100px]/page:col-span-7"
            :models="data.models"
            :selected-model="selectedModel"
            :is-fetching="isFetching"
            @toggle-model="toggleModel"
          />
          <ReasoningEffortCard
            class="@min-[1100px]/page:col-span-5"
            :summary="data.summary"
            :efforts="data.reasoningEfforts"
            :is-fetching="isFetching"
          />
        </div>

        <HarnessModelCard
          :points="data.harnessModels"
          :selected-harness="selectedHarness"
          :selected-model="selectedModel"
          :is-fetching="isFetching"
          @toggle-harness="toggleHarness"
          @toggle-harness-model="toggleHarnessModel"
        />
      </div>
    </div>
  </div>
</template>
