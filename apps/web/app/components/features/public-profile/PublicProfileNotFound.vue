<script setup lang="ts">
defineProps<{
  isOwner: boolean
}>()

const emit = defineEmits<{
  openSettings: []
}>()
</script>

<template>
  <section class="mx-auto flex max-w-[460px] flex-col items-center py-20 text-center">
    <div
      class="flex size-16 items-center justify-center rounded-full bg-(--md-sys-color-surface-container-high) text-muted-foreground"
    >
      <GoogleIcon name="public_off" :size="28" />
    </div>

    <h1 class="mt-5 text-[22px] font-normal text-foreground">该公开主页不可访问</h1>
    <p class="ds-caption mt-2 leading-relaxed text-muted-foreground">
      {{
        isOwner
          ? '你的公开个人主页当前处于关闭状态。开启后，此链接即可向外部展示你的汇总数据。'
          : '该账号尚未开启公开个人主页，或链接地址不存在。'
      }}
    </p>

    <div class="mt-6 flex flex-wrap items-center justify-center gap-2.5">
      <button
        v-if="isOwner"
        type="button"
        class="ds-btn ds-btn--filled"
        @click="emit('openSettings')"
      >
        <GoogleIcon name="public" :size="18" />
        <span>开启公开主页</span>
      </button>

      <NuxtLink to="/" class="ds-btn ds-btn--tonal">
        <span>返回首页</span>
      </NuxtLink>
    </div>
  </section>
</template>
