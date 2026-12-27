<template>
  <footer class="mx-auto mt-10 flex max-w-[1040px] flex-col items-center gap-3 px-4 pb-12 text-center sm:px-6">
    <div
      class="flex max-w-[680px] items-start gap-2.5 text-left text-[12px] leading-relaxed text-muted-foreground sm:items-center sm:text-center"
    >
      <GoogleIcon name="verified_user" :size="18" class="mt-0.5 shrink-0 text-primary sm:mt-0" />
      <p>
        此页面由账号本人主动开启公开展示，仅包含汇总后的 Token 用量、活跃节律、模型与工具偏好统计；不展示费用估算、联系方式、设备信息、项目路径或对话内容。
      </p>
    </div>

    <div class="ds-micro flex items-center gap-3 text-muted-foreground">
      <NuxtLink to="/" class="transition-colors hover:text-foreground">
        由 TokTaken 提供数据驱动
      </NuxtLink>
    </div>
  </footer>
</template>
