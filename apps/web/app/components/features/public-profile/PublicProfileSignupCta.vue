<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    displayName: string
    slug: string
    variant?: 'banner' | 'card'
  }>(),
  {
    variant: 'card',
  }
)

const registerTo = computed(() => ({
  path: '/login',
  query: {
    from: 'share',
    ref: props.slug,
    next: '/',
  },
}))
</script>

<template>
  <section
    v-if="variant === 'banner'"
    class="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-(--md-sys-color-primary-container)/65 px-5 py-4"
    aria-label="扫码注册引导"
  >
    <div class="flex min-w-0 items-center gap-3">
      <span
        class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
      >
        <GoogleIcon name="qr_code_2" :size="20" />
      </span>
      <div class="min-w-0">
        <p class="ds-title-s text-(--md-sys-color-on-primary-container)">
          正在浏览 {{ displayName }} 的 TokTaken 数据名片
        </p>
        <p class="ds-micro text-(--md-sys-color-on-primary-container)/80">
          免费注册接入你的 AI 编程工具，1 分钟生成同款 2:3 分享图并参与排行榜。
        </p>
      </div>
    </div>

    <NuxtLink :to="registerTo" class="ds-btn ds-btn--filled ds-btn--sm shrink-0">
      <GoogleIcon name="person_add" :size="17" />
      <span>免费注册，生成我的名片</span>
    </NuxtLink>
  </section>

  <section
    v-else
    class="rounded-[24px] bg-card p-6 sm:p-8"
    aria-label="加入 TokTaken 注册引导"
  >
    <div class="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
      <div class="max-w-[580px] space-y-2">
        <span
          class="inline-flex items-center gap-1.5 rounded-full bg-(--md-sys-color-secondary-container) px-3 py-1 text-[12px] font-medium text-(--md-sys-color-on-secondary-container)"
        >
          <GoogleIcon name="auto_awesome" :size="15" :filled="true" />
          <span>记录你的每一次 AI 协作</span>
        </span>
        <h2 class="text-[22px] font-normal leading-snug text-foreground sm:text-[24px]">
          也想生成像 {{ displayName }} 一样的公开数据主页？
        </h2>
        <p class="ds-caption leading-relaxed text-muted-foreground">
          支持 Claude Code、Codex、Cursor、Antigravity 等多工具自动统计，实时追踪 Token 消耗、活跃热力图与模型偏好，随时一键导出 2:3 分享图。
        </p>
      </div>

      <div class="flex shrink-0 flex-wrap items-center gap-2.5">
        <NuxtLink :to="registerTo" class="ds-btn ds-btn--filled">
          <GoogleIcon name="person_add" :size="18" />
          <span>免费注册开始使用</span>
        </NuxtLink>
        <NuxtLink to="/leaderboard" class="ds-btn ds-btn--tonal">
          <GoogleIcon name="leaderboard" :size="18" />
          <span>查看公开排行榜</span>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>
