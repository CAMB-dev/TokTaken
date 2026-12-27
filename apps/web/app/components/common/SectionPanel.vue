<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  /** 表格等贴边内容：正文不加内边距，由内容自己控制 */
  flush?: boolean
}>()
</script>

<template>
  <section class="ds-card flex flex-col overflow-hidden">
    <header class="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-6 pt-5">
      <div class="min-w-0">
        <h2 class="ds-title-m">{{ title }}</h2>
        <p v-if="description" class="ds-card__sub max-w-[76ch]">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </header>
    <div :class="flush ? 'relative mt-2 min-w-0 flex-1 overflow-x-auto' : 'flex min-w-0 flex-1 flex-col px-6 pt-5 pb-6'">
      <slot />
    </div>
  </section>
</template>
