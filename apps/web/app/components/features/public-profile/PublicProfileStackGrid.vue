<script setup lang="ts">
import type {
  PublicProfileDimensionItem,
  PublicProfileReasoningEffortItem,
  PublicProfileSummary,
} from '@toktaken/shared'

defineProps<{
  summary: PublicProfileSummary
  models: PublicProfileDimensionItem[]
  harnesses: PublicProfileDimensionItem[]
  reasoningEfforts: PublicProfileReasoningEffortItem[]
}>()
</script>

<template>
  <div class="grid items-start gap-5 lg:grid-cols-12">
    <PublicProfileModelsCard class="lg:col-span-7" :models="models" />
    <div class="space-y-5 lg:col-span-5">
      <PublicProfileToolsCard :harnesses="harnesses" />
      <PublicProfileReasoningCard :summary="summary" :efforts="reasoningEfforts" />
    </div>
  </div>
</template>
