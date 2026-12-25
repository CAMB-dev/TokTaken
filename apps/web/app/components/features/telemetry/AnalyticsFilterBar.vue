<script setup lang="ts">
import type { TelemetryAnalyticsFilterOptions, TelemetryRequestType } from '@toktaken/shared'
import type { AnalyticsFilterKey } from '~/composables/shared/useAnalyticsFilters'
import { computed } from 'vue'
import { formatRequestTypeLabel } from '~/lib/telemetry-format'

const props = defineProps<{
  filters: Partial<Record<AnalyticsFilterKey, string>>
  filterOptions: TelemetryAnalyticsFilterOptions
  hasFilters: boolean
}>()

const emit = defineEmits<{
  'update:filter': [key: AnalyticsFilterKey, value: string | undefined]
  resetFilters: []
}>()

const requestTypes: TelemetryRequestType[] = ['main', 'subagent', 'compact', 'other']
const plain = (value: string) => ({ value, label: value })

const dimensions = computed(() => [
  {
    key: 'model' as const,
    label: '模型',
    options: props.filterOptions.models.map(plain),
  },
  {
    key: 'harness' as const,
    label: 'Harness',
    options: props.filterOptions.harnesses.map(plain),
  },
  {
    key: 'deviceId' as const,
    label: '设备',
    options: props.filterOptions.devices.map((device) => ({
      value: device.id,
      label: device.name,
      sublabel: device.kind,
    })),
  },
  {
    key: 'requestType' as const,
    label: '请求类型',
    options: (props.filterOptions.requestTypes.length
      ? props.filterOptions.requestTypes
      : requestTypes
    ).map((value) => ({ value, label: formatRequestTypeLabel(value) })),
  },
])
</script>

<template>
  <div class="flex min-h-8 flex-wrap items-center gap-2" role="group" aria-label="筛选">
    <AnalyticsFilterDropdown
      v-for="dimension in dimensions"
      :key="dimension.key"
      :label="dimension.label"
      :options="dimension.options"
      :model-value="filters[dimension.key]"
      @update:model-value="(value) => emit('update:filter', dimension.key, value)"
    />
    <button
      v-if="hasFilters"
      type="button"
      class="ds-btn ds-btn--text ds-btn--sm"
      @click="emit('resetFilters')"
    >
      清除筛选
    </button>
  </div>
</template>
