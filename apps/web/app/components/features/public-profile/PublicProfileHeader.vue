<script setup lang="ts">
defineProps<{
  isAuthenticated: boolean
  isOwner: boolean
}>()

const emit = defineEmits<{
  openSettings: []
}>()
</script>

<template>
  <header class="sticky top-0 z-30 bg-background/95 backdrop-blur-sm">
    <div class="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-3 px-4 sm:px-6">
      <NuxtLink to="/" class="flex items-center gap-2.5 rounded-full">
        <TokTakenLogoMark size="sm" />
        <span class="ds-title-l font-medium text-foreground">TokTaken</span>
        <span class="ds-micro hidden text-muted-foreground sm:inline">公开主页</span>
      </NuxtLink>

      <div class="flex items-center gap-2">
        <button
          v-if="isOwner"
          type="button"
          class="ds-btn ds-btn--text ds-btn--sm"
          @click="emit('openSettings')"
        >
          <GoogleIcon name="tune" :size="18" />
          <span>公开设置</span>
        </button>

        <NuxtLink v-if="isAuthenticated" to="/" class="ds-btn ds-btn--tonal ds-btn--sm">
          <span>进入控制台</span>
        </NuxtLink>
        <NuxtLink v-else to="/login" class="ds-btn ds-btn--tonal ds-btn--sm">
          <span>登录</span>
        </NuxtLink>
      </div>
    </div>
  </header>
</template>
