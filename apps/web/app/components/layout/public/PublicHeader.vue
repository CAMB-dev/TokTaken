<script setup lang="ts">
const navAnchors = [
  { label: '核心能力', href: '#capabilities' },
  { label: '接入流程', href: '#integration' },
] as const
</script>

<template>
  <header class="sticky top-0 z-30 bg-background">
    <div class="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-4 md:px-6">
      <NuxtLink to="/" class="mr-auto flex items-center gap-2.5 rounded-full">
        <TokTakenLogoMark size="sm" />
        <span class="ds-title-l font-medium">TokTaken</span>
      </NuxtLink>
      <nav class="hidden items-center md:flex" aria-label="首页导航">
        <a
          v-for="item in navAnchors"
          :key="item.href"
          :href="item.href"
          class="ds-btn ds-btn--text text-muted-foreground"
        >
          {{ item.label }}
        </a>
        <NuxtLink to="/leaderboard" class="ds-btn ds-btn--text text-muted-foreground">
          公开排行榜
        </NuxtLink>
      </nav>
      <NuxtLink to="/login" class="ds-btn ds-btn--tonal">登录</NuxtLink>
    </div>
  </header>
</template>
