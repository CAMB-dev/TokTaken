<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useConsoleSearch } from '~/composables/shared/useConsoleSearch'

const rootRef = useTemplateRef<HTMLElement>('root')
const query = ref('')
const open = ref(false)
const activeIndex = ref(0)
const { results } = useConsoleSearch(query)

const activeId = computed(() =>
  open.value && results.value[activeIndex.value] ? `console-search-${activeIndex.value}` : undefined
)

watch(query, () => {
  activeIndex.value = 0
  open.value = true
})
onClickOutside(rootRef, () => (open.value = false))

function move(step: number) {
  open.value = true
  const count = results.value.length
  if (count > 0) activeIndex.value = (activeIndex.value + step + count) % count
}

async function go(index: number) {
  const target = results.value[index]
  if (!target) return
  open.value = false
  query.value = ''
  await navigateTo(target.to)
  open.value = false
}
</script>

<template>
  <div ref="root" class="ds-search" role="search" @focusout="!rootRef?.contains($event.relatedTarget as Node) && (open = false)">
    <GoogleIcon name="search" :size="24" class="pointer-events-none absolute left-4 text-muted-foreground" />
    <input
      v-model="query"
      type="search"
      role="combobox"
      placeholder="搜索页面或组织"
      aria-label="搜索页面或组织"
      aria-controls="console-search-results"
      aria-autocomplete="list"
      :aria-expanded="open"
      :aria-activedescendant="activeId"
      @focus="open = true"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="go(activeIndex)"
      @keydown.esc="open = false"
    >
    <div v-if="open" id="console-search-results" class="ds-search__results" role="listbox">
      <button
        v-for="(item, index) in results"
        :id="`console-search-${index}`"
        :key="item.key"
        type="button"
        role="option"
        tabindex="-1"
        :aria-selected="index === activeIndex"
        :class="['ds-menu__item px-4', index === activeIndex && 'is-hover']"
        @mousedown.prevent
        @click="go(index)"
      >
        <GoogleIcon :name="item.icon" :size="20" />
        <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
        <span class="ds-micro">{{ item.group }}</span>
      </button>
      <p v-if="results.length === 0" class="ds-caption px-4 py-2">没有匹配的页面或组织</p>
    </div>
  </div>
</template>
