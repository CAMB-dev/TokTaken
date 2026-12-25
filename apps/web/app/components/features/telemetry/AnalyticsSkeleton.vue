<template>
  <div class="space-y-5" aria-busy="true" aria-label="正在加载 Token 统计">
    <div class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4">
      <div v-for="index in 4" :key="index" class="ds-card ds-card--pad space-y-5">
        <div class="ds-skeleton h-5 w-24" />
        <div class="ds-skeleton h-10 w-32" />
        <div class="ds-skeleton h-7" />
      </div>
    </div>
    <div class="grid gap-5 @min-[1100px]/page:grid-cols-12">
      <div class="ds-card ds-card--pad @min-[1100px]/page:col-span-8">
        <div class="ds-skeleton h-5 w-24" />
        <div class="ds-skeleton mt-6 h-72" />
      </div>
      <div class="ds-card ds-card--pad space-y-5 @min-[1100px]/page:col-span-4">
        <div class="ds-skeleton h-5 w-24" />
        <div v-for="index in 5" :key="index" class="ds-skeleton h-8" />
      </div>
    </div>
  </div>
</template>
