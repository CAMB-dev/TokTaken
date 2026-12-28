<script setup lang="ts">
import type { ApproveDeviceAuthSessionResponse } from '@toktaken/shared'
import { computed, onBeforeUnmount, ref } from 'vue'
import { getDeviceKindOption } from '~/lib/device-utils'

const props = defineProps<{
  result: ApproveDeviceAuthSessionResponse
}>()

const copied = ref(false)
const copyError = ref<string | null>(null)
let resetTimer: ReturnType<typeof setTimeout> | null = null

const kindOption = computed(() => getDeviceKindOption(props.result.device.kind))

async function copyDeviceKey() {
  copyError.value = null
  try {
    await navigator.clipboard.writeText(props.result.deviceKey)
    copied.value = true
    if (resetTimer) {
      clearTimeout(resetTimer)
    }
    resetTimer = setTimeout(() => {
      copied.value = false
      resetTimer = null
    }, 2000)
  } catch {
    copyError.value = '无法自动复制到剪贴板，请检查浏览器剪贴板权限后重试'
  }
}

onBeforeUnmount(() => {
  if (resetTimer) {
    clearTimeout(resetTimer)
  }
})
</script>

<template>
  <div>
    <div class="flex items-center gap-3">
      <ToneIcon name="check_circle" tone="green" size="lg" />
      <div class="min-w-0">
        <h1 class="ds-headline-s">已授权设备</h1>
        <p class="ds-caption truncate">已创建设备「{{ result.device.name }}」</p>
      </div>
    </div>

    <p class="ds-caption mt-5 text-muted-foreground">
      命令行终端正在自动接收密钥并完成绑定，请返回终端继续配置 Harness。
    </p>

    <dl class="ds-kv mt-6">
      <dt>设备名称</dt>
      <dd class="truncate">{{ result.device.name }}</dd>
      <dt>设备类型</dt>
      <dd>{{ kindOption.label }}</dd>
    </dl>

    <InlineAlert v-if="copyError" class="mt-5">{{ copyError }}</InlineAlert>

    <div class="mt-8 flex flex-wrap items-center justify-between gap-3">
      <button
        type="button"
        class="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        @click="copyDeviceKey"
      >
        <GoogleIcon :name="copied ? 'check' : 'content_copy'" :size="14" />
        {{ copied ? '已复制凭证' : '复制凭证' }}
      </button>

      <NuxtLink to="/devices" class="ds-btn ds-btn--tonal">查看设备列表</NuxtLink>
    </div>
  </div>
</template>
