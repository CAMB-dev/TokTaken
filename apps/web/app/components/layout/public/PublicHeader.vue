<script setup lang="ts">
import { Button } from '~/components/ui/button'

const navAnchors = [
  { label: '核心能力', href: '#capabilities' },
  { label: '接入流程', href: '#integration' },
] as const
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur-md">
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
      <NuxtLink to="/" class="flex items-center gap-2.5">
        <TokTakenLogoMark size="sm" />
        <span class="text-lg font-semibold tracking-tight text-foreground">TokTaken</span>
      </NuxtLink>

      <nav class="hidden items-center gap-7 md:flex" aria-label="首页导航">
        <a
          v-for="item in navAnchors"
          :key="item.href"
          :href="item.href"
          class="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {{ item.label }}
        </a>
      </nav>

      <div class="flex items-center gap-3">
        <Button as-child size="sm" class="rounded-full px-5">
          <NuxtLink to="/login">登录</NuxtLink>
        </Button>
      </div>
    </div>
  </header>
</template>
