<script setup lang="ts">
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '~/components/ui/dialog'

defineProps<{ title: string }>()

const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :show-close-button="false"
      class="gap-0 rounded-(--md-sys-shape-corner-extra-large) bg-muted p-6 shadow-(--md-sys-elevation-level3) ring-0 sm:max-w-[480px]"
    >
      <DialogTitle class="ds-headline-s text-2xl leading-8 font-normal">{{ title }}</DialogTitle>
      <DialogDescription class="mt-4">
        <slot name="description" />
      </DialogDescription>
      <slot />
    </DialogContent>
  </Dialog>
</template>
