<script setup lang="ts">
import type { OverviewRankingBarRow } from '~/lib/overview-rankings'

defineProps<{
  rows: OverviewRankingBarRow[]
  isFetching?: boolean
  uppercaseTopLabel?: boolean
}>()
</script>

<template>
  <ul
    role="list"
    :class="['space-y-3.5 transition-opacity duration-150', isFetching && 'opacity-70']"
  >
    <li
      v-for="(row, index) in rows"
      :key="row.key"
      :class="index === 0 && 'pb-0.5'"
      :title="row.detailTitle"
    >
      <div class="flex items-baseline justify-between gap-3">
        <span
          :class="[
            'min-w-0 flex-1 truncate font-medium text-foreground',
            index === 0 ? 'text-xl leading-7' : 'text-sm',
            index === 0 && uppercaseTopLabel && 'uppercase',
          ]"
        >
          {{ row.label }}
        </span>
        <span class="ds-num flex shrink-0 items-baseline gap-2 text-sm">
          <span class="font-medium text-foreground">{{ row.formattedValue }}</span>
          <span class="min-w-[44px] text-right text-xs text-muted-foreground">
            {{ row.formattedShare }}
          </span>
        </span>
      </div>
      <ProgressMeter
        :class="[index === 0 ? 'mt-2' : 'mt-1.5', 'h-1.5']"
        :value="row.share"
        :label="`${row.label}占比`"
      />
    </li>
  </ul>
</template>
