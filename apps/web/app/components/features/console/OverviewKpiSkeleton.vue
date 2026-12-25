<template>
  <div
    class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4"
    aria-busy="true"
    aria-label="正在加载今日总览"
  >
    <div v-for="index in 4" :key="index" class="ds-card ds-card--pad space-y-4">
      <div class="ds-skeleton h-5 w-24" />
      <div class="ds-skeleton h-10 w-32" />
      <div class="ds-skeleton h-4 w-28" />
      <div class="ds-skeleton mt-4 h-6" />
    </div>
  </div>
</template>
