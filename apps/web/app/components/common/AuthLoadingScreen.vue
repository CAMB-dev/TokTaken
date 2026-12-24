<script setup lang="ts">
import { Skeleton } from '~/components/ui/skeleton'
</script>

<template>
  <div class="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4">
    <div class="flex flex-col items-center gap-4">
      <TokTakenLogoMark size="lg" />
      <div class="flex flex-col items-center gap-2">
        <Skeleton class="h-4 w-32 rounded-full" />
        <Skeleton class="h-3 w-48 rounded-full" />
      </div>
    </div>
  </div>
</template>
