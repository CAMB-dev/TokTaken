<script setup lang="ts">
import type { PersonalAnalyticsDashboardResponse, TelemetryBreakdownItem } from '@toktaken/shared'
import type { AnalyticsFilterKey } from '~/composables/shared/useAnalyticsFilters'
import { computed, ref } from 'vue'
import { formatReasoningEffortLabel, formatRequestTypeLabel } from '~/lib/telemetry-format'

type Breakdowns = PersonalAnalyticsDashboardResponse['breakdowns']

defineProps<{
  breakdowns: Breakdowns
  filters: Partial<Record<AnalyticsFilterKey, string>>
}>()

const emit = defineEmits<{ toggleFilter: [key: AnalyticsFilterKey, value: string] }>()

const tabs: Array<{
  id: Exclude<keyof Breakdowns, 'models'>
  label: string
  /** 缺省表示该维度不支持筛选 */
  filterKey?: AnalyticsFilterKey
  format?: (item: TelemetryBreakdownItem) => string
}> = [
  { id: 'harnesses', label: 'Harness', filterKey: 'harness' },
  { id: 'devices', label: '设备', filterKey: 'deviceId' },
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
