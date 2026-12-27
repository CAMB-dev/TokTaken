<script setup lang="ts">
import type { OverviewRankingSortBy, PersonalHarnessModelPoint } from '@toktaken/shared'
import type { HarnessModelTableSortKey, SortDirection } from '~/lib/models-tools'

const props = defineProps<{
  rows: PersonalHarnessModelPoint[]
  topPairKey: string | null
  selectedHarness: string | null
  selectedModel: string | null
  harnessColorMap: ReadonlyMap<string, string>
  shareMetric: OverviewRankingSortBy
  sortKey: HarnessModelTableSortKey
  sortDirection: SortDirection
  isFetching?: boolean
}>()

const emit = defineEmits<{
  sort: [key: HarnessModelTableSortKey]
  toggleHarnessModel: [harness: string, model: string]
}>()

const SORT_COLUMNS: ReadonlyArray<{ key: HarnessModelTableSortKey; label: string }> = [
  { key: 'tokens', label: 'Token 消耗' },
  { key: 'cost', label: '预估额度' },
  { key: 'cacheHitRate', label: '缓存命中率' },
  { key: 'speed', label: '模型速度' },
  { key: 'turnDuration', label: '轮均耗时' },
  { key: 'turns', label: '轮次 / 请求' },
]

function ariaSortFor(key: HarnessModelTableSortKey): 'ascending' | 'descending' | 'none' {
  if (props.sortKey !== key) return 'none'
  return props.sortDirection === 'asc' ? 'ascending' : 'descending'
}
</script>

<template>
  <div class="-mx-6 overflow-x-auto">
    <table
      :class="[
        'ds-table ds-table--dense border-separate border-spacing-0 transition-opacity duration-150',
        isFetching && 'opacity-70',
      ]"
    >
      <thead>
        <tr>
          <th class="w-12 !pr-2">
            <span class="inline-flex w-6 justify-center">#</span>
          </th>
          <th class="min-w-[160px] !pl-2">模型</th>
          <th class="min-w-[120px] whitespace-nowrap">Harness</th>
          <th
            v-for="col in SORT_COLUMNS"
            :key="col.key"
            class="is-num whitespace-nowrap"
            :aria-sort="ariaSortFor(col.key)"
          >
            <button
              type="button"
              :class="[
                'inline-flex cursor-pointer items-center gap-1 font-medium transition-colors hover:text-foreground',
                sortKey === col.key ? 'text-primary' : 'text-muted-foreground',
              ]"
              @click="emit('sort', col.key)"
            >
              <span>{{ col.label }}</span>
              <GoogleIcon
                v-if="sortKey === col.key"
                :name="sortDirection === 'asc' ? 'arrow_upward' : 'arrow_downward'"
                :size="14"
              />
            </button>
          </th>
        </tr>
      </thead>
      <tbody>
        <HarnessModelMetricsTableRow
          v-for="(row, index) in rows"
          :key="row.key"
          :row="row"
          :rank="index + 1"
          :is-top="row.key === topPairKey"
          :is-selected="selectedHarness === row.harness && selectedModel === row.model"
          :harness-color="harnessColorMap.get(row.harness) ?? 'var(--ds-series-1)'"
          :share-metric="shareMetric"
          :sort-key="sortKey"
          @toggle="(harness, model) => emit('toggleHarnessModel', harness, model)"
        />
      </tbody>
    </table>
  </div>
</template>
