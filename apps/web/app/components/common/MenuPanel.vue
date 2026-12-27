<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DropdownMenuContent } from '~/components/ui/dropdown-menu'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{ align?: 'start' | 'end'; class?: HTMLAttributes['class'] }>(),
  { align: 'start', class: undefined }
)
</script>

<template>
  <DropdownMenuContent :align="align" :class="cn('ds-menu', props.class)">
    <slot />
  </DropdownMenuContent>
</template>
