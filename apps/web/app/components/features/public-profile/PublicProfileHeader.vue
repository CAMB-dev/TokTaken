<script setup lang="ts">
withDefaults(
  defineProps<{
    isAuthenticated: boolean
    activeSection?: 'profile' | 'leaderboard'
    referralSlug?: string | null
  }>(),
  {
    activeSection: 'profile',
    referralSlug: null,
  }
)
</script>

<template>
  <header class="sticky top-0 z-30 bg-background/95 backdrop-blur-sm">
    <div class="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-3 px-4 sm:px-6">
      <div class="flex items-center gap-4">
        <NuxtLink to="/" class="flex items-center gap-2.5 rounded-full">
          <TokTakenLogoMark size="sm" />
          <span class="ds-title-l font-medium text-foreground">TokTaken</span>
        </NuxtLink>

        <nav class="flex items-center gap-1" aria-label="公开页面导航">
          <NuxtLink
            to="/leaderboard"
            :class="[
              'ds-btn ds-btn--text ds-btn--sm',
              activeSection === 'leaderboard'
                ? 'bg-(--md-sys-color-secondary-container)/70 font-medium text-(--md-sys-color-on-secondary-container)'
                : 'text-muted-foreground',
            ]"
          >
            <GoogleIcon name="leaderboard" :size="17" />
            <span>排行榜</span>
          </NuxtLink>
        </nav>
      </div>

      <div class="flex items-center gap-2">
        <NuxtLink v-if="isAuthenticated" to="/" class="ds-btn ds-btn--tonal ds-btn--sm">
          <GoogleIcon name="space_dashboard" :size="17" />
          <span>控制台</span>
        </NuxtLink>
        <NuxtLink
          v-else
          :to="
            referralSlug
              ? { path: '/login', query: { from: 'share', ref: referralSlug, next: '/' } }
              : '/login'
          "
          class="ds-btn ds-btn--filled ds-btn--sm"
        >
          <span>免费注册</span>
        </NuxtLink>
      </div>
    </div>
  </header>
</template>
