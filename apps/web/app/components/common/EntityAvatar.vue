<script setup lang="ts">
import type { Tone } from '~/lib/tones'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { cn } from '~/lib/utils'

withDefaults(
  defineProps<{
    name: string
    initials: string
    src?: string | null
    tone?: Tone
    size?: 'md' | 'lg'
  }>(),
  { src: null, tone: 'blue', size: 'md' }
)
</script>

<template>
  <Avatar :class="cn('shrink-0 after:hidden', size === 'lg' ? 'size-12' : 'size-8')">
    <AvatarImage v-if="src" :src="src" :alt="name" />
    <AvatarFallback
      :class="
        cn(
          `ds-tone-${tone} bg-(--ds-tone) font-medium text-(--ds-on-tone)`,
          size === 'lg' ? 'text-base' : 'text-xs'
        )
      "
    >
      {{ initials }}
    </AvatarFallback>
  </Avatar>
</template>
