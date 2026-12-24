<script setup lang="ts">
import type { Component } from 'vue'
import { Badge } from '~/components/ui/badge'
import { cn } from '~/lib/utils'

export type FeatureBadgeTone = 'blue' | 'emerald' | 'amber'

const props = defineProps<{
  title: string
  description: string
  tag: string
  icon: Component
  tone: FeatureBadgeTone
}>()

const toneClassMap: Record<FeatureBadgeTone, string> = {
  blue: 'bg-nav-blue text-nav-blue-foreground',
  emerald: 'bg-nav-emerald text-nav-emerald-foreground',
  amber: 'bg-nav-amber text-nav-amber-foreground',
}
</script>

<template>
  <article
    class="flex flex-col justify-between rounded-3xl border border-border/75 bg-card p-6 shadow-2xs transition-shadow hover:shadow-sm"
  >
    <div>
      <div class="flex items-center justify-between gap-3">
        <span
          :class="
            cn('flex size-11 items-center justify-center rounded-full', toneClassMap[props.tone])
          "
        >
          <component :is="props.icon" class="size-5" />
        </span>
        <Badge variant="secondary" class="rounded-full text-[11px] font-medium">
          {{ props.tag }}
        </Badge>
      </div>

      <h3 class="mt-5 text-lg font-semibold tracking-tight text-foreground">
        {{ props.title }}
      </h3>
      <p class="mt-2.5 text-sm leading-relaxed text-muted-foreground">
        {{ props.description }}
      </p>
    </div>
  </article>
</template>
