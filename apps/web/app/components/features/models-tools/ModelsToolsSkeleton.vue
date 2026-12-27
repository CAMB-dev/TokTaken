<template>
  <div class="space-y-5" aria-busy="true" aria-label="正在加载模型与工具数据">
    <div class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-4">
      <div v-for="i in 4" :key="i" class="ds-card ds-card--pad space-y-3 pt-[18px]">
        <div class="ds-skeleton h-4 w-28" />
        <div class="ds-skeleton h-9 w-40" />
        <div class="ds-skeleton h-3.5 w-32" />
        <div class="border-t pt-3">
          <div class="ds-skeleton h-3.5 w-full" />
        </div>
      </div>
    </div>

    <div class="grid gap-5 @min-[1100px]/page:grid-cols-12">
      <div class="ds-card ds-card--pad space-y-4 pt-[18px] @min-[1100px]/page:col-span-7">
        <div class="flex items-center justify-between gap-3">
          <div class="ds-skeleton h-5 w-32" />
          <div class="ds-skeleton h-8 w-64 rounded-full" />
        </div>
        <div v-for="row in 5" :key="row" class="space-y-2">
          <div class="flex items-center justify-between gap-3">
            <div class="ds-skeleton h-4 w-40" />
            <div class="ds-skeleton h-4 w-24" />
          </div>
          <div class="ds-skeleton h-1.5 w-full rounded-full" />
        </div>
      </div>

      <div class="ds-card ds-card--pad space-y-4 pt-[18px] @min-[1100px]/page:col-span-5">
        <div class="flex items-center justify-between gap-3">
          <div class="ds-skeleton h-5 w-28" />
          <div class="ds-skeleton h-8 w-28 rounded-full" />
        </div>
        <div class="flex items-end justify-between gap-4 pb-2">
          <div class="flex items-baseline gap-2">
            <div class="ds-skeleton h-9 w-24" />
            <div class="ds-skeleton h-3.5 w-20" />
          </div>
          <div class="space-y-1.5">
            <div class="ds-skeleton ml-auto h-3.5 w-24" />
            <div class="ds-skeleton ml-auto h-3.5 w-20" />
          </div>
        </div>
        <div v-for="row in 3" :key="row" class="space-y-2">
          <div class="ds-skeleton h-4 w-full" />
          <div class="ds-skeleton h-1.5 w-full rounded-full" />
        </div>
      </div>
    </div>

    <div class="ds-card ds-card--pad space-y-4 pt-[18px]">
      <div class="ds-skeleton h-5 w-36" />
      <div class="ds-skeleton h-[320px] w-full rounded-xl" />
      <div class="ds-skeleton h-5 w-52" />
      <div class="space-y-2.5 pt-2">
        <div v-for="i in 4" :key="i" class="ds-skeleton h-11 w-full rounded-lg" />
      </div>
    </div>
  </div>
</template>
