<script setup lang="ts">
import type {
  PersonalAnalyticsDashboardResponse,
  PersonalAnalyticsQueryParams,
  TelemetryBreakdownItem,
} from '@toktaken/shared'
import { computed, ref } from 'vue'
import {
  formatReasoningEffortLabel,
  formatRequestTypeLabel,
} from '~/lib/telemetry-format'
import { cn } from '~/lib/utils'

type SecondaryTab = 'requestTypes' | 'harnesses' | 'devices' | 'reasoningEfforts'

const props = defineProps<{
  breakdowns: PersonalAnalyticsDashboardResponse['breakdowns']
  filters: Pick<PersonalAnalyticsQueryParams, 'deviceId' | 'harness' | 'model' | 'requestType'>
}>()

const emit = defineEmits<{
  toggleFilter: [key: 'deviceId' | 'harness' | 'model' | 'requestType', value: string]
}>()

const activeTab = ref<SecondaryTab>('requestTypes')

const tabs: Array<{ id: SecondaryTab; label: string }> = [
  { id: 'requestTypes', label: '请求类型' },
  { id: 'harnesses', label: 'Harness' },
  { id: 'devices', label: '接入设备' },
  { id: 'reasoningEfforts', label: '推理强度' },
]

const secondaryConfig = computed(() => {
  switch (activeTab.value) {
    case 'requestTypes':
      return {
        items: props.breakdowns.requestTypes,
        selectedKey: props.filters.requestType,
        interactive: true,
        barToneClass: 'bg-chart-3',
        filterKey: 'requestType' as const,
        formatter: (item: TelemetryBreakdownItem) => formatRequestTypeLabel(item.key),
      }
    case 'harnesses':
      return {
        items: props.breakdowns.harnesses,
        selectedKey: props.filters.harness,
        interactive: true,
        barToneClass: 'bg-chart-2',
        filterKey: 'harness' as const,
        formatter: undefined,
      }
    case 'devices':
      return {
        items: props.breakdowns.devices,
        selectedKey: props.filters.deviceId,
        interactive: true,
        barToneClass: 'bg-chart-4',
        filterKey: 'deviceId' as const,
        formatter: undefined,
      }
    case 'reasoningEfforts':
    default:
      return {
        items: props.breakdowns.reasoningEfforts,
        selectedKey: undefined,
        interactive: false,
        barToneClass: 'bg-chart-5',
        filterKey: null,
        formatter: (item: TelemetryBreakdownItem) => formatReasoningEffortLabel(item.key),
      }
  }
})

function handleSecondarySelect(key: string) {
  if (secondaryConfig.value.filterKey) {
    emit('toggleFilter', secondaryConfig.value.filterKey, key)
  }
}
</script>

<template>
  <section class="grid grid-cols-1 gap-5 lg:grid-cols-2">
    <SectionPanel
      title="模型分布"
      description="点击任意模型条目即可联动筛选整个分析看板。"
    >
      <DimensionBreakdownList
        :items="breakdowns.models"
        :selected-key="filters.model"
        bar-tone-class="bg-chart-1"
        empty-text="当前窗口暂无模型消耗记录"
        @select="(key) => emit('toggleFilter', 'model', key)"
      />
    </SectionPanel>

    <SectionPanel
      title="多维归因拆解"
      description="按请求类型、Agent Harness、接入设备与推理强度查看消耗构成。"
    >
      <template #actions>
        <div class="inline-flex flex-wrap items-center rounded-full bg-secondary/75 p-1" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.id"
            :class="
              cn(
                'cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                activeTab === tab.id
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              )
            "
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>
      </template>

      <DimensionBreakdownList
        :items="secondaryConfig.items"
        :selected-key="secondaryConfig.selectedKey"
        :interactive="secondaryConfig.interactive"
        :bar-tone-class="secondaryConfig.barToneClass"
        :label-formatter="secondaryConfig.formatter"
        @select="handleSecondarySelect"
      />
    </SectionPanel>
  </section>
</template>
