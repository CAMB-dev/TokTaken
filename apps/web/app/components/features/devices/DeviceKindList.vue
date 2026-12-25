<script setup lang="ts">
import type { DeviceKind } from '@toktaken/shared'

const deviceKinds: Array<{ kind: DeviceKind; label: string; description: string; icon: string }> = [
  { kind: 'desktop', label: '电脑', description: 'Windows 或 Linux 工作站', icon: 'desktop_windows' },
  { kind: 'mac', label: 'Mac', description: 'MacBook、Mac Studio 等', icon: 'laptop_mac' },
  { kind: 'server', label: '服务器', description: '物理机、云主机', icon: 'dns' },
  { kind: 'vm', label: '虚拟机', description: '沙箱、CI Runner', icon: 'deployed_code' },
  { kind: 'other', label: '其他', description: '容器、边缘设备', icon: 'memory' },
]
</script>

<template>
  <section aria-labelledby="device-kind-title">
    <h2 id="device-kind-title" class="ds-grouptitle">支持的设备类型</h2>
    <ul class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-5">
      <li v-for="item in deviceKinds" :key="item.kind" class="ds-card flex items-center gap-3 p-4">
        <ToneIcon :name="item.icon" tone="green" />
        <div class="min-w-0">
          <p class="ds-title-s">{{ item.label }}</p>
          <p class="ds-micro">{{ item.description }}</p>
        </div>
      </li>
    </ul>
  </section>
</template>
