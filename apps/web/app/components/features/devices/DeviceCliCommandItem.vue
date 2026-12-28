<script setup lang="ts">
import type { DeviceCliCommandSpec } from '~/lib/device-utils'
import { onBeforeUnmount, ref } from 'vue'

const props = defineProps<{
  item: DeviceCliCommandSpec
}>()

const copied = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | null = null

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(props.item.command)
    copied.value = true
    if (resetTimer) clearTimeout(resetTimer)
    resetTimer = setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    copied.value = false
  }
}

onBeforeUnmount(() => {
  if (resetTimer) clearTimeout(resetTimer)
})
</script>

<template>
  <article
    class="flex flex-col rounded-[16px] border border-(--md-sys-color-outline-variant)/25 bg-(--md-sys-color-surface-container-low)/75 px-3.5 pt-2.5 pb-3.5 transition-colors hover:border-(--md-sys-color-outline-variant)/50 hover:bg-(--md-sys-color-surface-container-low)"
  >
    <div class="flex items-center justify-between gap-2">
      <h3 class="text-[13.5px] leading-5 font-medium text-foreground">
        {{ item.title }}
      </h3>
      <button
        type="button"
        class="ds-state -mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        :aria-label="copied ? `已复制 ${item.command}` : `复制命令 ${item.command}`"
        :title="copied ? '已复制' : '复制命令'"
        @click="copyCommand"
      >
        <GoogleIcon
          :name="copied ? 'check' : 'content_copy'"
          :size="16"
          :class="copied && 'text-(--ds-status-success-fg)'"
        />
      </button>
    </div>

    <div
      class="-mx-1 mt-2 rounded-[10px] bg-(--md-sys-color-surface-container-lowest) px-3 py-2"
    >
      <p
        class="ds-num text-[12.5px] leading-[18px] font-medium break-words text-foreground"
        :title="item.command"
      >
        {{ item.command }}
      </p>
    </div>

    <p class="ds-micro mt-2 text-muted-foreground">
      {{ item.description }}
    </p>
  </article>
</template>
