<template>
  <div class="space-y-5" aria-busy="true" aria-label="正在加载公开排行榜">
    <div class="grid gap-4 sm:grid-cols-3">
      <div v-for="idx in 3" :key="idx" class="ds-skeleton h-[230px] rounded-[22px]" />
    </div>
    <div class="ds-skeleton h-[340px] rounded-[20px]" />
  </div>
</template>
