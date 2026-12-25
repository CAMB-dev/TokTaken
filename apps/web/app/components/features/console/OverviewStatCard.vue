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
      <h2 class="ds-card__title">{{ title }}</h2>
    </header>

    <slot />

    <div v-if="$slots.footer" class="mt-auto pt-5">
      <slot name="footer" />
    </div>
  </article>
</template>
