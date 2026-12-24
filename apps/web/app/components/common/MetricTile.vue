<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Skeleton } from '~/components/ui/skeleton'

withDefaults(
  defineProps<{
    label: string
    value: string
    caption?: string
    loading?: boolean
  }>(),
  {
    caption: undefined,
    loading: false,
  }
)
</script>

<template>
  <Card class="gap-3 py-5">
    <CardHeader class="px-5">
      <CardTitle class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {{ label }}
      </CardTitle>
    </CardHeader>
    <CardContent class="space-y-1 px-5">
      <Skeleton v-if="loading" class="h-7 w-24" />
      <p v-else class="text-2xl font-semibold tracking-tight text-foreground">
        {{ value }}
      </p>
      <p v-if="caption" class="text-xs text-muted-foreground">
        {{ caption }}
      </p>
    </CardContent>
  </Card>
</template>
