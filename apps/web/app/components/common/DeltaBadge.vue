<script setup lang="ts">
import { computed } from 'vue'
import { formatDeltaPercent } from '~/lib/telemetry-format'

const props = withDefaults(
  defineProps<{
    /** Period-over-period delta rate (e.g. 0.184 for +18.4%), or null when yesterday baseline is 0 */
    rate: number | null
    /** Yesterday same-time formatted baseline value shown inside the hover popover */
    baselineValue?: string
    /** Local HH:mm cutoff time used to explain the comparison window */
    cutoffTime?: string
    polarity?: 'higher-is-good' | 'lower-is-good' | 'neutral'
  }>(),
  {
    baselineValue: undefined,
    cutoffTime: undefined,
    polarity: 'higher-is-good',
  }
)

const formatted = computed(() => formatDeltaPercent(props.rate))

const direction = computed<'up' | 'down' | 'flat' | 'none'>(() => {
  if (props.rate === null || !Number.isFinite(props.rate)) return 'none'
  const pct = props.rate * 100
  if (Math.abs(pct) < 0.05) return 'flat'
  return pct > 0 ? 'up' : 'down'
})

const iconName = computed(() => {
  if (direction.value === 'up') return 'trending_up'
  if (direction.value === 'down') return 'trending_down'
  return 'trending_flat'
})

const toneClass = computed(() => {
  if (props.polarity === 'neutral' || direction.value === 'flat' || direction.value === 'none') {
    return ''
  }
  const isUp = direction.value === 'up'
  const isGood = props.polarity === 'higher-is-good' ? isUp : !isUp
  return isGood ? 'ds-delta--good' : 'ds-delta--bad'
})

const popoverDescription = computed(() =>
  props.cutoffTime
    ? `对比昨日 00:00 至 ${props.cutoffTime}（截止同一时刻）的累计数据。`
    : '对比昨日 00:00 至当前同一时刻的累计数据。'
)
</script>

<template>
  <div v-if="formatted !== null" :class="['ds-delta items-center gap-0', toneClass]">
    <GoogleIcon :name="iconName" :size="16" class="shrink-0" />
    <span class="ds-num ml-1.5 mr-2 font-medium whitespace-nowrap">{{ formatted }}</span>
    <span class="inline-flex items-baseline font-normal whitespace-nowrap text-muted-foreground">
      <span>较</span>
      <InfoPopover side="top" align="center">
        <button type="button" class="ds-delta__trigger">昨日同期</button>
        <template #content>
          <p class="ds-title-s text-foreground">昨日同期</p>
          <p class="ds-micro mt-1 text-muted-foreground">{{ popoverDescription }}</p>
          <div
            v-if="baselineValue"
            class="ds-micro mt-2.5 flex items-center justify-between gap-4 border-t pt-2"
          >
            <span class="text-muted-foreground">昨日同期</span>
            <span class="ds-num font-medium text-foreground">{{ baselineValue }}</span>
          </div>
        </template>
      </InfoPopover>
    </span>
  </div>

  <div v-else class="ds-micro inline-flex items-baseline text-muted-foreground">
    <InfoPopover side="top" align="center">
      <button type="button" class="ds-delta__trigger">昨日同期</button>
      <template #content>
        <p class="ds-title-s text-foreground">昨日同期</p>
        <p class="ds-micro mt-1 text-muted-foreground">{{ popoverDescription }}</p>
        <p class="ds-micro mt-2 border-t pt-2 text-muted-foreground">该时段暂无可对比记录。</p>
      </template>
    </InfoPopover>
    <span>无记录</span>
  </div>
</template>
