<script setup lang="ts">
import type {
  OrganizationAnalyticsDashboardResponse,
  TelemetryBreakdownItem,
} from '@toktaken/shared'
import type { AnalyticsFilterKey } from '~/composables/shared/useAnalyticsFilters'
import { computed, ref } from 'vue'
import { formatReasoningEffortLabel, formatRequestTypeLabel } from '~/lib/telemetry-format'

type Breakdowns = OrganizationAnalyticsDashboardResponse['breakdowns']
type OrganizationFilterKey = Exclude<AnalyticsFilterKey, 'deviceId'>

defineProps<{
  breakdowns: Breakdowns
  filters: Partial<Record<OrganizationFilterKey, string>>
}>()

const emit = defineEmits<{ toggleFilter: [key: OrganizationFilterKey, value: string] }>()

const tabs: Array<{
  id: Exclude<keyof Breakdowns, 'models'>
  label: string
  filterKey?: OrganizationFilterKey
  format?: (item: TelemetryBreakdownItem) => string
}> = [
  { id: 'harnesses', label: 'Harness', filterKey: 'harness' },
  {
    id: 'requestTypes',
    label: '请求类型',
    filterKey: 'requestType',
    format: (item) => formatRequestTypeLabel(item.key),
  },
  {
    id: 'reasoningEfforts',
    label: '推理强度',
    format: (item) => formatReasoningEffortLabel(item.key),
  },
]

const activeId = ref(tabs[0]?.id)
const activeTab = computed(() => tabs.find((tab) => tab.id === activeId.value))
</script>

<template>
  <section class="ds-card flex flex-col pt-2" aria-label="用量分布">
    <div class="ds-tabs ds-tabs--secondary px-2" role="group">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        :class="['ds-tab', tab.id === activeId && 'is-active']"
        :aria-pressed="tab.id === activeId"
        @click="activeId = tab.id"
      >
        {{ tab.label }}
      </button>
    </div>
    <div v-if="activeTab" class="flex flex-1 flex-col px-6 pt-4 pb-6">
      <DimensionBreakdownList
        :items="breakdowns[activeTab.id]"
        :selected-key="activeTab.filterKey ? filters[activeTab.filterKey] : undefined"
        :interactive="Boolean(activeTab.filterKey)"
        :label-formatter="activeTab.format"
        @select="(key) => activeTab?.filterKey && emit('toggleFilter', activeTab.filterKey, key)"
      />
    </div>
  </section>
</template>
