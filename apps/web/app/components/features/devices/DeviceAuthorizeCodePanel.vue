<script setup lang="ts">
import type { ApproveDeviceAuthSessionResponse } from '@toktaken/shared'
import { computed, ref } from 'vue'
import { getDeviceKindOption } from '~/lib/device-utils'
import { formatZhDateTime } from '~/lib/organization-utils'

const props = defineProps<{
  result: ApproveDeviceAuthSessionResponse
}>()

const copied = ref(false)
const copyError = ref<string | null>(null)

const kindOption = computed(() => getDeviceKindOption(props.result.device.kind))
const expiresLabel = computed(() => formatZhDateTime(props.result.codeExpiresAt))

async function copyAuthorizationCode() {
  copyError.value = null
  try {
    await navigator.clipboard.writeText(props.result.authorizationCode)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    copyError.value = '无法自动复制到剪贴板，请手动选中下方凭证复制'
  }
}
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

    <dl class="ds-kv mt-6">
      <dt>设备名称</dt>
      <dd class="truncate">{{ result.device.name }}</dd>
      <dt>设备类型</dt>
      <dd>{{ kindOption.label }}</dd>
      <dt>有效截止</dt>
      <dd class="ds-num">{{ expiresLabel ?? '10 分钟内' }}</dd>
    </dl>

    <InlineAlert v-if="copyError" class="mt-5">{{ copyError }}</InlineAlert>

    <div class="ds-field mt-6">
      <label for="device-auth-code" class="ds-field__label">授权凭证</label>
      <div class="flex items-center gap-2">
        <input
          id="device-auth-code"
          :value="result.authorizationCode"
          readonly
          class="ds-input ds-num flex-1"
          @focus="($event.target as HTMLInputElement)?.select()"
        >
        <button
          type="button"
          class="ds-btn ds-btn--filled shrink-0"
          @click="copyAuthorizationCode"
        >
          <GoogleIcon :name="copied ? 'check' : 'content_copy'" :size="18" />
          {{ copied ? '已复制' : '复制凭证' }}
        </button>
      </div>
      <p class="ds-micro mt-1 text-muted-foreground">
        将此凭证粘贴回命令行终端，客户端会自动换取本机设备密钥。
      </p>
    </div>

    <div class="mt-8 flex flex-wrap justify-end gap-2">
      <NuxtLink to="/devices" class="ds-btn ds-btn--tonal">查看设备列表</NuxtLink>
    </div>
  </div>
</template>
