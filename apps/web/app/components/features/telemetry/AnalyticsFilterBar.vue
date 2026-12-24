<script setup lang="ts">
import type {
  PersonalAnalyticsQueryParams,
  TelemetryAnalyticsFilterOptions,
  TelemetryRangePreset,
  TelemetryRequestType,
} from '@toktaken/shared'
import type { AnalyticsBucketOption } from '~/lib/telemetry-format'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { formatRequestTypeLabel } from '~/lib/telemetry-format'
import { cn } from '~/lib/utils'

const props = defineProps<{
  range: TelemetryRangePreset
  bucket: AnalyticsBucketOption
  filters: Pick<PersonalAnalyticsQueryParams, 'deviceId' | 'harness' | 'model' | 'requestType'>
  filterOptions?: TelemetryAnalyticsFilterOptions
  isFetching?: boolean
}>()

const emit = defineEmits<{
  'update:range': [value: TelemetryRangePreset]
  'update:bucket': [value: AnalyticsBucketOption]
  'update:filter': [key: 'deviceId' | 'harness' | 'model' | 'requestType', value: string | undefined]
  resetFilters: []
  refresh: []
}>()

const deviceOptions = computed(() =>
  (props.filterOptions?.devices ?? []).map((device) => ({
    value: device.id,
    label: device.name,
    sublabel: device.kind,
  }))
)

const harnessOptions = computed(() =>
  (props.filterOptions?.harnesses ?? []).map((item) => ({ value: item, label: item }))
)

const modelOptions = computed(() =>
  (props.filterOptions?.models ?? []).map((item) => ({ value: item, label: item }))
)

const requestTypeOptions = computed(() => {
  const types: TelemetryRequestType[] =
    props.filterOptions?.requestTypes?.length
      ? props.filterOptions.requestTypes
      : ['main', 'subagent', 'compact', 'other']
  return types.map((item) => ({ value: item, label: formatRequestTypeLabel(item) }))
})

const activeFilterCount = computed(() =>
  [props.filters.deviceId, props.filters.harness, props.filters.model, props.filters.requestType]
    .filter(Boolean).length
)
</script>

<template>
  <section class="rounded-3xl border border-border/75 bg-card p-4 shadow-2xs sm:px-5">
    <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <AnalyticsTimeControls
        :range="range"
        :bucket="bucket"
        @update:range="emit('update:range', $event)"
        @update:bucket="emit('update:bucket', $event)"
      />

      <div class="flex flex-wrap items-center gap-2">
        <AnalyticsFilterDropdown
          label="设备"
          icon="devices"
          :model-value="filters.deviceId"
          :options="deviceOptions"
          @update:model-value="(val) => emit('update:filter', 'deviceId', val)"
        />
        <AnalyticsFilterDropdown
          label="Harness"
          icon="hub"
          :model-value="filters.harness"
          :options="harnessOptions"
          @update:model-value="(val) => emit('update:filter', 'harness', val)"
        />
        <AnalyticsFilterDropdown
          label="模型"
          icon="memory"
          :model-value="filters.model"
          :options="modelOptions"
          @update:model-value="(val) => emit('update:filter', 'model', val)"
        />
        <AnalyticsFilterDropdown
          label="类型"
          icon="layers"
          :model-value="filters.requestType"
          :options="requestTypeOptions"
          all-label="全部请求类型"
          @update:model-value="(val) => emit('update:filter', 'requestType', val)"
        />

        <Button
          v-if="activeFilterCount > 0"
          variant="ghost"
          size="sm"
          class="h-9 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
          @click="emit('resetFilters')"
        >
          <GoogleIcon name="close" :size="16" />
          <span>重置 ({{ activeFilterCount }})</span>
        </Button>

        <Button
          variant="outline"
          size="icon"
          class="size-9 rounded-full border-border/80"
          aria-label="刷新统计数据"
          :disabled="isFetching"
          @click="emit('refresh')"
        >
          <GoogleIcon name="refresh" :size="18" :class="cn(isFetching && 'animate-spin')" />
        </Button>
      </div>
    </div>
  </section>
</template>
