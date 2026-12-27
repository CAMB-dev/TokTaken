<script setup lang="ts">
defineProps<{
  isAuthenticated: boolean
  isUserPublic: boolean
}>()

const emit = defineEmits<{
  openSettings: []
}>()
</script>

<template>
  <section class="flex flex-col items-center rounded-[20px] bg-card px-6 py-16 text-center">
    <div
      class="flex size-14 items-center justify-center rounded-full bg-(--md-sys-color-surface-container-high) text-muted-foreground"
    >
      <GoogleIcon name="leaderboard" :size="26" />
    </div>
    <h2 class="mt-4 text-[18px] font-medium text-foreground">当前周期暂无公开上榜记录</h2>
    <p class="ds-caption mt-1.5 max-w-[420px] text-muted-foreground">
      只有主动开启「公开个人主页」且在所选周期内有用量上报的账号会出现在此榜单。
    </p>

    <div class="mt-5 flex flex-wrap items-center justify-center gap-2.5">
      <button
        v-if="isAuthenticated && !isUserPublic"
        type="button"
        class="ds-btn ds-btn--filled"
        @click="emit('openSettings')"
      >
        <GoogleIcon name="public" :size="18" />
        <span>开启我的公开主页</span>
      </button>
      <NuxtLink v-else-if="!isAuthenticated" to="/login" class="ds-btn ds-btn--tonal">
        <span>登录并参与</span>
      </NuxtLink>
    </div>
  </section>
</template>
