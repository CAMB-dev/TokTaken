<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'

defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <Card class="gap-4 rounded-3xl border-border/75 py-5 shadow-2xs">
    <CardHeader class="px-6">
      <CardTitle class="text-base font-semibold">
        {{ title }}
      </CardTitle>
      <CardDescription v-if="description">
        {{ description }}
      </CardDescription>
    </CardHeader>
    <CardContent class="px-6">
      <slot />
    </CardContent>
  </Card>
</template>
