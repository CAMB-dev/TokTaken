<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { formatDeltaPercent } from '~/lib/telemetry-format'

export interface MetricTabItem {
  key: string
  label: string
  value: string
  valueTitle?: string
  unit?: string
  deltaRate?: number | null
  deltaTitle?: string
  subText?: string
}

interface ResolvedDelta {
  text: string
  icon: 'trending_up' | 'trending_down' | 'trending_flat'
  toneClass: string
}

const props = withDefaults(
  defineProps<{
    tabs: MetricTabItem[]
    compact?: boolean
    ariaLabel?: string
  }>(),
  {
    compact: false,
    ariaLabel: undefined,
  }
)

defineSlots<{
  default?: () => unknown
  actions?: () => unknown
  footer?: () => unknown
}>()

const active = defineModel<string>({ required: true })

function resolveDelta(rate: number | null | undefined): ResolvedDelta | null {
  const text = formatDeltaPercent(rate)
  if (text === null || rate === null || rate === undefined) return null
  const pct = rate * 100
  if (Math.abs(pct) < 0.05) {
    return { text, icon: 'trending_flat', toneClass: '' }
  }
  return pct > 0
    ? { text, icon: 'trending_up', toneClass: 'ds-delta--good' }
    : { text, icon: 'trending_down', toneClass: 'ds-delta--bad' }
}

const resolvedTabs = computed(() =>
  props.tabs.map((tab) => ({
    ...tab,
    hasDelta: tab.deltaRate !== undefined,
    delta: tab.deltaRate !== undefined ? resolveDelta(tab.deltaRate) : null,
  }))
)

function onTabKeydown(event: KeyboardEvent, index: number) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const step = event.key === 'ArrowLeft' ? -1 : 1
  const next = props.tabs[(index + step + props.tabs.length) % props.tabs.length]
  if (!next) return
  active.value = next.key
  const list = (event.currentTarget as HTMLElement | null)?.parentElement
  void nextTick(() => {
    list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus()
  })
}
</script>

<template>
  <section
    class="ds-card ds-mtc ds-mtc--align-footer"
    :class="{ 'ds-mtc--compact': compact }"
  >
    <div class="ds-mtc__head">
      <div class="ds-mtc__tabs" role="tablist" :aria-label="ariaLabel">
        <button
          v-for="(tab, index) in resolvedTabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="ds-mtc__tab"
          :class="{ 'is-active': tab.key === active }"
          :aria-selected="tab.key === active"
          :tabindex="tab.key === active ? 0 : -1"
          @click="active = tab.key"
          @keydown="onTabKeydown($event, index)"
        >
          <span class="ds-mtc__label">{{ tab.label }}</span>
          <span class="ds-mtc__figure" :title="tab.valueTitle">
            {{ tab.value }}<span v-if="tab.unit" class="ds-mtc__unit">{{ tab.unit }}</span>
          </span>
          <span class="ds-mtc__delta" :title="tab.deltaTitle">
            <template v-if="tab.hasDelta">
              <span v-if="tab.delta" :class="['ds-delta', tab.delta.toneClass]">
                <GoogleIcon :name="tab.delta.icon" :size="16" />
                <span class="ds-num">{{ tab.delta.text }}</span>
              </span>
              <span v-else class="ds-micro text-muted-foreground">—</span>
            </template>
            <span v-else-if="tab.subText" class="ds-micro text-muted-foreground">
              {{ tab.subText }}
            </span>
          </span>
        </button>

        <TabIndicator
          :active-key="active"
          active-selector=".ds-mtc__tab.is-active"
          item-selector=".ds-mtc__tab"
          :inset="16"
        />
      </div>

      <div v-if="$slots.actions" class="ds-mtc__actions">
        <slot name="actions" />
      </div>
    </div>

    <div class="ds-mtc__plot" role="tabpanel">
      <slot />
    </div>

    <footer v-if="$slots.footer" class="ds-mtc__footer">
      <slot name="footer" />
    </footer>
  </section>
</template>
