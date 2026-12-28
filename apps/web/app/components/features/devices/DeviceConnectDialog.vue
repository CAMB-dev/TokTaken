<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { buildDeviceSetupCommand } from '~/lib/device-utils'

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  closed: []
}>()

const CONNECT_STEPS = [
  {
    title: '运行命令',
    detail: '在目标设备终端执行上方命令，终端会自动生成一条授权链接。',
  },
  {
    title: '浏览器确认授权',
    detail: '打开链接填写设备名称并授权，复制页面生成的一次性授权凭证。',
  },
  {
    title: '粘贴凭证并选择 Harness',
    detail: '将凭证粘贴回终端完成密钥下发，勾选要启用的 Harness 并按需同步本机历史数据。',
  },
] as const

const runtimeConfig = useRuntimeConfig()
const copied = ref(false)
const copyError = ref<string | null>(null)

const setupCommand = computed(() =>
  buildDeviceSetupCommand(runtimeConfig.public.apiBaseUrl)
)

watch(open, (isOpen, wasOpen) => {
  if (isOpen) {
    copied.value = false
    copyError.value = null
  } else if (wasOpen) {
    emit('closed')
  }
})

async function copyCommand() {
  copyError.value = null
  try {
    await navigator.clipboard.writeText(setupCommand.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    copyError.value = '无法自动复制到剪贴板，请手动选中命令复制'
  }
}
</script>

<template>
  <AppDialog v-model:open="open" title="接入新设备">
    <template #description>
      在目标设备的终端运行下方命令，按提示完成授权并配置 Harness 上报。
    </template>

    <div class="mt-5 space-y-6">
      <InlineAlert v-if="copyError">{{ copyError }}</InlineAlert>

      <div class="ds-field">
        <label for="device-setup-command" class="ds-field__label">接入命令</label>
        <div class="flex items-center gap-2">
          <input
            id="device-setup-command"
            :value="setupCommand"
            readonly
            class="ds-input ds-num flex-1"
            @focus="($event.target as HTMLInputElement)?.select()"
          >
          <button
            type="button"
            class="ds-btn ds-btn--filled shrink-0"
            @click="copyCommand"
          >
            <GoogleIcon :name="copied ? 'check' : 'content_copy'" :size="18" />
            {{ copied ? '已复制' : '复制命令' }}
          </button>
        </div>
      </div>

      <StepList :steps="CONNECT_STEPS" vertical />

      <div class="ds-modal__foot">
        <button type="button" class="ds-btn ds-btn--text" @click="open = false">
          关闭
        </button>
      </div>
    </div>
  </AppDialog>
</template>
