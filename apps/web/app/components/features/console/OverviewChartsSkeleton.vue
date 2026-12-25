<template>
  <div
    class="grid items-stretch gap-5 @min-[1100px]/page:grid-cols-12"
    aria-busy="true"
    aria-label="正在加载总览趋势图"
  >
    <div class="ds-card ds-card--pad space-y-5 @min-[1100px]/page:col-span-8">
      <div class="flex flex-wrap gap-8">
        <div v-for="index in 3" :key="index" class="space-y-2">
          <div class="ds-skeleton h-4 w-20" />
          <div class="ds-skeleton h-9 w-28" />
          <div class="ds-skeleton h-4 w-16" />
        </div>
      </div>
      <div class="ds-skeleton h-[325px] w-full" />
      <div class="flex items-center justify-between pt-2">
        <div class="ds-skeleton h-4 w-24" />
        <div class="ds-skeleton h-6 w-28" />
      </div>
    </div>

    <div class="ds-card ds-card--pad space-y-5 @min-[1100px]/page:col-span-4">
      <div class="grid grid-cols-2 gap-4">
        <div v-for="index in 2" :key="index" class="space-y-2">
          <div class="ds-skeleton h-4 w-16" />
          <div class="ds-skeleton h-9 w-24" />
          <div class="ds-skeleton h-4 w-20" />
        </div>
      </div>
      <div class="ds-skeleton h-[372px] w-full" />
    </div>
  </div>
</template>
