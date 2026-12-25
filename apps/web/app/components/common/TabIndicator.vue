<script setup lang="ts">
import type {
  TabIndicatorInsetMode,
  TabIndicatorKey,
  TabIndicatorUpdateReason,
} from '~/lib/tab-indicator'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import {
  createTabIndicatorState,
  measureActiveTabGeometry,
  resolveTabIndicatorUpdate,
} from '~/lib/tab-indicator'

const props = withDefaults(
  defineProps<{
    activeKey?: TabIndicatorKey
    groupKey?: TabIndicatorKey
    activeSelector?: string
    itemSelector?: string
    inset?: TabIndicatorInsetMode
  }>(),
  {
    activeKey: undefined,
    groupKey: undefined,
    activeSelector: '.ds-tab.is-active, .ds-tab[data-state="active"]',
    itemSelector: '.ds-tab',
    inset: 'auto',
  }
)

const indicatorRef = useTemplateRef<HTMLElement>('indicator')
const state = ref(createTabIndicatorState())

let containerEl: HTMLElement | null = null
let resizeObserver: ResizeObserver | null = null
let mutationObserver: MutationObserver | null = null
let disposed = false

const indicatorStyle = computed(() => ({
  transform: `translate3d(${state.value.x}px, 0, 0)`,
  width: `${state.value.width}px`,
}))

function observeTabs(container: HTMLElement) {
  if (!resizeObserver) return
  resizeObserver.disconnect()
  resizeObserver.observe(container)
  for (const item of container.querySelectorAll<HTMLElement>(props.itemSelector)) {
    resizeObserver.observe(item)
  }
}

function sync(reason: TabIndicatorUpdateReason) {
  if (disposed || !containerEl || typeof window === 'undefined') return
  const activeTab = containerEl.querySelector<HTMLElement>(props.activeSelector)
  const activeIdentity = props.activeKey !== undefined ? props.activeKey : activeTab
  const geometry = activeTab
    ? measureActiveTabGeometry(containerEl, activeTab, props.inset)
    : null
  state.value = resolveTabIndicatorUpdate(state.value, {
    geometry,
    activeIdentity,
    groupKey: props.groupKey,
    reason,
  })
}

watch(
  () => state.value.ready && state.value.visible,
  (isReady) => {
    if (!containerEl?.dataset) return
    if (isReady) containerEl.dataset.tabIndicatorReady = 'true'
    else delete containerEl.dataset.tabIndicatorReady
  },
  { flush: 'post' }
)

watch([() => props.activeKey, () => props.groupKey], () => sync('change'), { flush: 'post' })

onMounted(() => {
  containerEl = indicatorRef.value?.parentElement ?? null
  if (!containerEl) return
  sync('mount')

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (props.activeKey !== undefined && !Object.is(state.value.activeIdentity, props.activeKey))
        return
      sync('layout')
    })
    observeTabs(containerEl)
  }

  if (typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver((records) => {
      if (!containerEl) return
      const childrenChanged = records.some(
        (r) => r.target !== indicatorRef.value && r.type === 'childList'
      )
      if (childrenChanged) observeTabs(containerEl)
      if (props.activeKey === undefined) {
        const attrChanged = records.some(
          (r) => r.target !== indicatorRef.value && r.target !== containerEl && r.type === 'attributes'
        )
        sync(attrChanged ? 'change' : 'layout')
      } else if (childrenChanged && Object.is(state.value.activeIdentity, props.activeKey)) {
        sync('layout')
      }
    })
    mutationObserver.observe(containerEl, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'data-state'],
    })
  }

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => sync('layout'))
  }
})

onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
  mutationObserver?.disconnect()
  if (containerEl?.dataset) delete containerEl.dataset.tabIndicatorReady
  containerEl = null
})
</script>

<template>
  <span
    v-show="state.visible"
    ref="indicator"
    class="ds-tabs__indicator"
    :class="{ 'is-animated': state.animated }"
    :style="indicatorStyle"
    aria-hidden="true"
  />
</template>
