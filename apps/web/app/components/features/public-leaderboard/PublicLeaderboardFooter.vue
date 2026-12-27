<template>
  <footer class="mx-auto mt-10 flex max-w-[1040px] flex-col items-center gap-3 px-4 pb-12 text-center sm:px-6">
    <div
      class="flex max-w-[720px] items-start gap-2.5 text-left text-[12px] leading-relaxed text-muted-foreground sm:items-center sm:text-center"
    >
      <GoogleIcon name="verified_user" :size="18" class="mt-0.5 shrink-0 text-primary sm:mt-0" />
      <p>
        公开排行榜仅收录主动开启「公开个人主页」的账号，关闭公开后将立即从榜单移除；不统计或展示费用、联系方式、设备或项目名。缓存命中率榜单优先排布有效输入达 50K Token 以上的开发者。
      </p>
    </div>
    <div class="ds-micro text-muted-foreground">
      <NuxtLink to="/" class="transition-colors hover:text-foreground">
        由 TokTaken 提供数据驱动
      </NuxtLink>
    </div>
  </footer>
</template>
