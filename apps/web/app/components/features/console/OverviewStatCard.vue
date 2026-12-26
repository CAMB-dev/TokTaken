<script setup lang="ts">
defineProps<{
  title: string
  icon: string
}>()
</script>

<template>
  <article class="ds-card ds-card--pad flex flex-col pt-[18px]">
    <header class="ds-card__head">
      <span class="ds-card__icon"><GoogleIcon :name="icon" :size="20" /></span>
      <h2 class="ds-card__title truncate">{{ title }}</h2>
      <div v-if="$slots.action" class="shrink-0">
        <slot name="action" />
      </div>
    </header>

    <slot />

    <div v-if="$slots.footer" class="mt-auto pt-5">
      <slot name="footer" />
    </div>
  </article>
</template>
