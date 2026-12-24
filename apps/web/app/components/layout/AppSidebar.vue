<script setup lang="ts">
import { Separator } from '~/components/ui/separator'
</script>

<template>
  <aside
    class="hidden w-64 shrink-0 flex-col justify-between border-r bg-card/50 px-3 py-4 md:flex"
  >
    <div class="space-y-4">
      <AppBrand />
      <Separator />
      <AppSidebarNav />
    </div>
    <AppSidebarFooter />
  </aside>
</template>
