<template>
  <div class="flex min-h-full flex-col items-center justify-center gap-4" aria-busy="true">
    <TokTakenLogoMark size="lg" />
    <SpinnerIcon :size="24" class="text-primary" />
    <span class="sr-only">正在加载</span>
  </div>
</template>
