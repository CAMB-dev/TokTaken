<template>
  <div class="space-y-5" aria-busy="true" aria-label="正在加载组织趋势数据">
    <div class="grid grid-cols-1 gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4">
      <div v-for="idx in 4" :key="idx" class="ds-skeleton h-[132px] rounded-[16px]" />
    </div>

    <div class="ds-skeleton h-[412px] rounded-[16px]" />

    <div class="grid gap-5 @min-[1100px]/page:grid-cols-12">
      <div class="ds-skeleton h-[420px] rounded-[16px] @min-[1100px]/page:col-span-6" />
      <div class="ds-skeleton h-[420px] rounded-[16px] @min-[1100px]/page:col-span-6" />
    </div>
  </div>
</template>
