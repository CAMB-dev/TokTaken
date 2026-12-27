<template>
  <div class="space-y-5" aria-busy="true" aria-label="正在加载公开个人主页">
    <div class="flex flex-col items-center pt-8 pb-6">
      <div class="ds-skeleton size-[108px] rounded-full" />
      <div class="ds-skeleton mt-4 h-6 w-24 rounded-full" />
      <div class="ds-skeleton mt-3 h-8 w-44 rounded-lg" />
      <div class="ds-skeleton mt-2 h-4 w-52 rounded-md" />
      <div class="mt-6 flex items-center gap-2">
        <div class="ds-skeleton h-9 w-20 rounded-full" />
        <div class="ds-skeleton h-9 w-20 rounded-full" />
        <div class="ds-skeleton h-9 w-16 rounded-full" />
        <div class="ds-skeleton h-9 w-24 rounded-full" />
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="idx in 4" :key="idx" class="ds-skeleton h-[156px] rounded-[20px]" />
    </div>

    <div class="ds-skeleton h-[220px] rounded-[20px]" />
    <div class="ds-skeleton h-[310px] rounded-[20px]" />
  </div>
</template>
