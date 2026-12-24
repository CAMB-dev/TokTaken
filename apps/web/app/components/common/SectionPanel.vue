<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'

defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <Card class="gap-4 rounded-3xl border-border/75 py-5 shadow-2xs">
    <CardHeader class="flex flex-col gap-3 px-6 sm:flex-row sm:items-start sm:justify-between">
      <div class="space-y-1">
        <CardTitle class="text-base font-medium">
          {{ title }}
        </CardTitle>
        <CardDescription v-if="description">
          {{ description }}
        </CardDescription>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </CardHeader>
    <CardContent class="px-6">
      <slot />
    </CardContent>
  </Card>
</template>
