<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    description?: string
    align?: 'center' | 'start'
  }>(),
  {
    title: undefined,
    description: undefined,
    align: 'center',
  }
)
</script>

<template>
  <div class="px-4 py-3.5">
    <div
      :class="[
        'flex justify-between gap-4',
        align === 'start' ? 'items-start' : 'items-center',
      ]"
    >
      <div
        :class="[
          'flex min-w-0 flex-1 gap-3',
          align === 'start' ? 'items-start' : 'items-center',
        ]"
      >
        <slot name="leading" />
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <slot name="title">
              <p v-if="title" class="ds-title-s truncate text-foreground">{{ title }}</p>
            </slot>
            <slot name="title-badge" />
          </div>
          <slot name="description">
            <p v-if="description" class="ds-micro mt-0.5 leading-relaxed text-muted-foreground">
              {{ description }}
            </p>
          </slot>
        </div>
      </div>

      <div v-if="$slots.trailing" class="flex shrink-0 items-center gap-2">
        <slot name="trailing" />
      </div>
    </div>

    <div v-if="$slots.below" class="mt-2.5">
      <slot name="below" />
    </div>
  </div>
</template>
