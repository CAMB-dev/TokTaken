<script setup lang="ts">
import { Skeleton } from '~/components/ui/skeleton'
</script>

<template>
  <div class="space-y-5" aria-busy="true" aria-label="正在加载 Token 统计数据">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div
        v-for="idx in 4"
        :key="idx"
        class="space-y-4 rounded-3xl border border-border/75 bg-card p-5"
      >
        <div class="flex items-start justify-between">
          <div class="space-y-2">
            <Skeleton class="h-3.5 w-20 rounded-full" />
            <Skeleton class="h-8 w-28 rounded-xl" />
          </div>
          <Skeleton class="size-10 rounded-full" />
        </div>
        <div class="space-y-1.5">
          <Skeleton class="h-3 w-32 rounded-full" />
          <Skeleton class="h-3 w-40 rounded-full" />
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <div class="space-y-4 rounded-3xl border border-border/75 bg-card p-6 xl:col-span-8">
        <div class="flex items-center justify-between">
          <Skeleton class="h-5 w-36 rounded-lg" />
          <Skeleton class="h-8 w-44 rounded-full" />
        </div>
        <Skeleton class="h-64 w-full rounded-2xl" />
      </div>
      <div class="space-y-4 rounded-3xl border border-border/75 bg-card p-6 xl:col-span-4">
        <Skeleton class="h-5 w-32 rounded-lg" />
        <Skeleton class="h-4 w-full rounded-full" />
        <div class="space-y-3 pt-2">
          <Skeleton v-for="row in 4" :key="row" class="h-12 w-full rounded-2xl" />
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div
        v-for="col in 2"
        :key="col"
        class="space-y-3 rounded-3xl border border-border/75 bg-card p-6"
      >
        <Skeleton class="h-5 w-36 rounded-lg" />
        <Skeleton v-for="row in 4" :key="row" class="h-12 w-full rounded-2xl" />
      </div>
    </div>
  </div>
</template>
