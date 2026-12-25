<template>
  <div aria-busy="true" aria-label="正在加载组织">
    <div class="mb-5 flex items-center gap-4 pt-12">
      <div class="ds-skeleton size-12 rounded-full" />
      <div class="space-y-2">
        <div class="ds-skeleton h-8 w-56" />
        <div class="ds-skeleton h-4 w-40" />
      </div>
    </div>
    <div class="grid gap-5 @min-[1100px]/page:grid-cols-12">
      <div class="ds-card h-80 @min-[1100px]/page:col-span-8" />
      <div class="ds-card h-64 @min-[1100px]/page:col-span-4" />
    </div>
  </div>
</template>
