<script setup lang="ts">
import type { DeviceSummary } from '@toktaken/shared'
import { computed } from 'vue'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'

const props = defineProps<{
  device: DeviceSummary
  busy?: boolean
}>()

const emit = defineEmits<{
  edit: [device: DeviceSummary]
  rotateKey: [device: DeviceSummary]
  revoke: [device: DeviceSummary]
  delete: [device: DeviceSummary]
}>()

const isActive = computed(() => props.device.status === 'active')
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        class="ds-btn ds-btn--icon"
        :disabled="busy"
        :aria-label="`管理设备「${device.name}」`"
        title="管理设备"
      >
        <SpinnerIcon v-if="busy" :size="20" />
        <GoogleIcon v-else name="more_vert" :size="24" />
      </button>
    </DropdownMenuTrigger>

    <MenuPanel align="end">
      <MenuItem icon="edit" label="编辑信息" @select="emit('edit', device)" />
      <MenuItem
        v-if="isActive"
        icon="key"
        label="轮换密钥"
        sublabel="生成新密钥，旧密钥立即失效"
        @select="emit('rotateKey', device)"
      />
      <MenuDivider />
      <MenuItem
        v-if="isActive"
        icon="block"
        danger
        label="吊销设备"
        @select="emit('revoke', device)"
      />
      <MenuItem icon="delete" danger label="删除设备" @select="emit('delete', device)" />
    </MenuPanel>
  </DropdownMenu>
</template>
