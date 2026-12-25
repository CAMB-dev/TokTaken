<script setup lang="ts">
defineProps<{ navCollapsed: boolean }>()

const emit = defineEmits<{ toggleNav: [] }>()
</script>

<template>
  <header class="ds-topbar">
    <div class="ds-topbar__brand">
      <button
        type="button"
        class="ds-btn ds-btn--icon max-[839px]:hidden"
        :aria-label="navCollapsed ? '展开导航' : '收起导航'"
        :title="navCollapsed ? '展开导航' : '收起导航'"
        :aria-expanded="!navCollapsed"
        @click="emit('toggleNav')"
      >
        <GoogleIcon name="menu" :size="24" />
      </button>
      <ConsoleBrand />
    </div>

    <ConsoleSearch class="max-[839px]:hidden" />

    <div class="ds-topbar__actions">
      <ConsoleAccountMenu />
    </div>
  </header>
</template>
