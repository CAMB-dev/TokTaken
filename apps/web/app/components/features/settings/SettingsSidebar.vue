<script setup lang="ts">
import type { SettingsTabId } from '~/composables/shared/useSettingsDialog'

export interface SettingsTabItem {
  id: SettingsTabId
  label: string
  icon: string
  indicator?: 'success'
}

const props = defineProps<{
  tabs: ReadonlyArray<SettingsTabItem>
  activeTab: SettingsTabId
}>()

const emit = defineEmits<{
  'update:activeTab': [tab: SettingsTabId]
}>()

function selectByOffset(currentIndex: number, offset: number) {
  const count = props.tabs.length
  if (count === 0) return
  const nextIndex = (currentIndex + offset + count) % count
  const target = props.tabs[nextIndex]
  if (target) {
    emit('update:activeTab', target.id)
  }
}

function handleKeydown(event: KeyboardEvent, index: number) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
    event.preventDefault()
    selectByOffset(index, 1)
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
    event.preventDefault()
    selectByOffset(index, -1)
  } else if (event.key === 'Home') {
    event.preventDefault()
    const first = props.tabs[0]
    if (first) emit('update:activeTab', first.id)
  } else if (event.key === 'End') {
    event.preventDefault()
    const last = props.tabs[props.tabs.length - 1]
    if (last) emit('update:activeTab', last.id)
  }
}
</script>

<template>
  <aside
    class="flex shrink-0 flex-col bg-(--md-sys-color-surface-container-low) px-4 pt-5 pb-3 sm:w-[228px] sm:px-3.5 sm:py-6"
  >
    <div class="mb-3 flex items-center justify-between px-2.5 sm:mb-5">
      <h2 class="ds-title-l text-foreground">设置</h2>
      <slot name="mobile-close" />
    </div>

    <div
      role="tablist"
      aria-label="设置分区"
      aria-orientation="vertical"
      class="flex gap-1.5 overflow-x-auto pb-1 sm:flex-col sm:gap-1 sm:overflow-visible sm:pb-0"
    >
      <button
        v-for="(tab, index) in tabs"
        :id="`settings-tab-${tab.id}`"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        :aria-controls="`settings-panel-${tab.id}`"
        :tabindex="activeTab === tab.id ? 0 : -1"
        :class="[
          'ds-state flex h-11 shrink-0 items-center gap-3 rounded-full px-3.5 text-left text-[14px] transition-colors sm:w-full',
          activeTab === tab.id
            ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
            : 'text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high) hover:text-foreground',
        ]"
        @click="emit('update:activeTab', tab.id)"
        @keydown="handleKeydown($event, index)"
      >
        <GoogleIcon :name="tab.icon" :filled="activeTab === tab.id" :size="20" />
        <span class="min-w-0 flex-1 truncate">{{ tab.label }}</span>
        <span
          v-if="tab.indicator === 'success'"
          class="size-2 shrink-0 rounded-full bg-(--ds-success)"
          title="已开启"
          aria-hidden="true"
        />
      </button>
    </div>
  </aside>
</template>
