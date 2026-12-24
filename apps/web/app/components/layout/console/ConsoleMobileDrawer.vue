<script setup lang="ts">
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '~/components/ui/sheet'

const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent side="left" class="flex w-[280px] flex-col justify-between bg-sidebar p-4">
      <div class="space-y-4">
        <SheetHeader class="px-1 text-left">
          <SheetTitle class="sr-only">控制台导航</SheetTitle>
          <ConsoleBrand />
        </SheetHeader>
        <ConsoleSidebarNav @navigate="open = false" />
      </div>
      <ConsoleSidebarFooter />
    </SheetContent>
  </Sheet>
</template>
