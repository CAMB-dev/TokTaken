<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { buildDeviceEnvSnippet } from '~/lib/device-utils'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  deviceName: string
  deviceKey: string
  mode: 'created' | 'rotated'
}>()

const runtimeConfig = useRuntimeConfig()
const copiedKey = ref(false)
const copiedEnv = ref(false)
const copyError = ref<string | null>(null)

const title = computed(() =>
  props.mode === 'rotated' ? `已轮换「${props.deviceName}」的密钥` : `已注册设备「${props.deviceName}」`
)

const envSnippet = computed(() =>
  buildDeviceEnvSnippet(props.deviceKey, runtimeConfig.public.apiBaseUrl)
)

watch(open, (isOpen) => {
  if (isOpen) {
    copiedKey.value = false
    copiedEnv.value = false
    copyError.value = null
  }
})

async function copyText(text: string, target: 'key' | 'env') {
  copyError.value = null
  try {
    await navigator.clipboard.writeText(text)
    if (target === 'key') {
      copiedKey.value = true
      setTimeout(() => {
        copiedKey.value = false
      }, 2000)
    } else {
      copiedEnv.value = true
      setTimeout(() => {
        copiedEnv.value = false
      }, 2000)
    }
  } catch {
    copyError.value = '无法自动复制到剪贴板，请手动选中内容复制'
  }
}
</script>

<template>
  <AppDialog v-model:open="open" :title="title">
    <template #description>
      将下方密钥写入本机 Harness 配置后，即可实时上报 Token 用量。
    </template>

    <div class="mt-5 space-y-4">
      <InlineAlert tone="warning" title="请立即保存此密钥">
        设备密钥仅在本次展示一次，关闭弹窗后无法再次查看；如遗失可随时在列表里轮换生成新密钥。
      </InlineAlert>

      <InlineAlert v-if="copyError">{{ copyError }}</InlineAlert>

      <div class="ds-field">
        <label for="revealed-device-key" class="ds-field__label">设备密钥</label>
        <div class="flex items-center gap-2">
          <input
            id="revealed-device-key"
            :value="deviceKey"
            readonly
            class="ds-input ds-num flex-1"
            @focus="($event.target as HTMLInputElement)?.select()"
          >
          <button
            type="button"
            class="ds-btn ds-btn--tonal shrink-0"
            @click="copyText(deviceKey, 'key')"
          >
            <GoogleIcon :name="copiedKey ? 'check' : 'content_copy'" :size="18" />
            {{ copiedKey ? '已复制' : '复制密钥' }}
          </button>
        </div>
      </div>

      <div class="ds-field">
        <div class="flex items-center justify-between gap-2">
          <label for="revealed-device-env" class="ds-field__label">环境变量片段</label>
          <button
            type="button"
            class="ds-btn ds-btn--text ds-btn--sm"
            @click="copyText(envSnippet, 'env')"
          >
            <GoogleIcon :name="copiedEnv ? 'check' : 'content_copy'" :size="16" />
            {{ copiedEnv ? '已复制' : '复制配置' }}
          </button>
        </div>
        <textarea
          id="revealed-device-env"
          :value="envSnippet"
          readonly
          rows="2"
          class="ds-input ds-num h-auto resize-none py-2.5 leading-5"
          @focus="($event.target as HTMLTextAreaElement)?.select()"
        />
      </div>

      <div class="ds-modal__foot">
        <button type="button" class="ds-btn ds-btn--filled" @click="open = false">
          我已保存
        </button>
      </div>
    </div>
  </AppDialog>
</template>
