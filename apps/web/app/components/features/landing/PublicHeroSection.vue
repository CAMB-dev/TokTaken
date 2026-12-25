<template>
  <section class="grid items-center gap-10 py-12 lg:grid-cols-12 lg:gap-12 lg:py-20">
    <div class="lg:col-span-5">
      <h1 class="text-[36px] leading-[44px] font-normal md:text-[45px] md:leading-[52px]">
        每一次 Token 消耗，<br>都查得清楚
      </h1>
      <p class="ds-lede mt-5">
        TokTaken 汇总各个模型、项目和 Agent Harness 的 Token 用量，按设备、模型和空间拆开看。个人和团队都能用。
      </p>
      <div class="mt-8 flex flex-wrap gap-2">
        <NuxtLink to="/login" class="ds-btn ds-btn--filled">登录控制台</NuxtLink>
        <a href="#integration" class="ds-btn ds-btn--outlined">查看接入流程</a>
      </div>
    </div>
    <PublicHeroPreview class="lg:col-span-7" />
  </section>
</template>
