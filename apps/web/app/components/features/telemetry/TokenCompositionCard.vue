<script setup lang="ts">
import type { PersonalAnalyticsSummary } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatCompactTokens,
  formatExactNumber,
  formatPercent,
  sortCacheWriteTtlEntries,
} from '~/lib/telemetry-format'

const props = defineProps<{ summary: PersonalAnalyticsSummary }>()

const segments = computed(() => {
  const s = props.summary
  const total = Math.max(s.totalTokens, 1)
  return [
    { label: '缓存读取', tokens: s.cacheReadTokens, bar: 'bg-chart-1' },
    { label: '未命中输入', tokens: s.inputTokens, bar: 'bg-chart-2' },
    { label: '输出', tokens: s.outputTokens, bar: 'bg-chart-3' },
    { label: '缓存写入', tokens: s.cacheWriteTokens, bar: 'bg-chart-4' },
  ].map((item) => ({ ...item, share: item.tokens / total }))
})

const ttlEntries = computed(() =>
  sortCacheWriteTtlEntries(props.summary.cacheWriteByTtl, props.summary.cacheWriteTokens)
)
</script>

<template>
  <SectionPanel title="Token 构成">
    <div class="flex h-7 gap-0.5" aria-hidden="true">
      <span
        v-for="item in segments.filter((segment) => segment.tokens > 0)"
        :key="item.label"
        :class="['min-w-0.5', item.bar]"
        :style="{ flexGrow: item.share, flexBasis: 0 }"
      />
    </div>

    <table class="mt-4 w-full">
      <tbody>
        <tr v-for="item in segments" :key="item.label">
          <th scope="row" class="py-1.5 text-left font-normal">
            <span class="flex items-center gap-2">
              <span :class="['ds-legend__key ds-legend__key--box', item.bar]" />{{ item.label }}
            </span>
          </th>
          <td class="ds-num py-1.5 text-right font-medium" :title="formatExactNumber(item.tokens)">
            {{ formatCompactTokens(item.tokens) }}
          </td>
          <td class="ds-num w-16 py-1.5 text-right text-muted-foreground">
            {{ formatPercent(item.share) }}
          </td>
        </tr>
      </tbody>
    </table>

    <h3 class="ds-title-s mt-6 border-t pt-5">缓存写入有效期</h3>
    <ul v-if="ttlEntries.length > 0" class="mt-3 space-y-3">
      <li v-for="tier in ttlEntries" :key="tier.key">
        <div class="mb-1.5 flex justify-between gap-3">
          <span>{{ tier.label }}</span>
          <span class="ds-num text-muted-foreground">
            {{ formatCompactTokens(tier.tokens) }} · {{ formatPercent(tier.share) }}
          </span>
        </div>
        <ProgressMeter :value="tier.share" :label="`${tier.label}占比`" />
      </li>
    </ul>
    <p v-else class="ds-caption mt-3">没有缓存写入</p>
  </SectionPanel>
</template>
