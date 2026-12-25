<script setup lang="ts">
const steps = [
  { title: '登录', detail: '用 GitHub 或手机号登录，个人空间会自动建好。' },
  { title: '注册设备', detail: '给每台机器建一条设备记录，复制它的设备密钥。' },
  { title: '开始上报', detail: '把密钥配置到本机的 Agent Harness，用量随后出现在控制台。' },
] as const
</script>

<template>
  <section id="integration" class="scroll-mt-20 pt-16">
    <h2 class="ds-headline-m mb-5">三步接入</h2>
    <div class="ds-card ds-card--pad">
      <StepList :steps="steps" />
      <NuxtLink to="/login" class="ds-btn ds-btn--tonal mt-8">登录并开始</NuxtLink>
    </div>
  </section>
</template>
