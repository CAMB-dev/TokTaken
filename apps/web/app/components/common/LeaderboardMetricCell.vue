<script setup lang="ts">
defineProps<{
  value: string
  valueTitle?: string
  share?: string | null
  barWidth: string
}>()
</script>

<template>
  <div class="flex items-center justify-end gap-3 whitespace-nowrap">
    <div
      class="hidden h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-(--md-sys-color-primary-container)/70 sm:block"
      aria-hidden="true"
    >
      <div class="h-full rounded-full bg-primary" :style="{ width: barWidth }" />
    </div>
    <div class="ds-num flex shrink-0 items-baseline justify-end gap-1.5">
      <span
        class="min-w-[72px] shrink-0 text-right font-medium text-foreground"
        :title="valueTitle"
      >
        {{ value }}
      </span>
      <span
        v-if="share !== undefined && share !== null"
        class="ds-micro w-11 shrink-0 text-right text-muted-foreground"
      >
        {{ share }}
      </span>
    </div>
  </div>
</template>
