<script setup lang="ts">
import type { NavBadgeTone } from '~/lib/console-nav'
import { cn } from '~/lib/utils'

defineProps<{
  label: string
  value: string
  subvalue?: string
  footnote: string
  icon: string
  tone: NavBadgeTone
  filled?: boolean
}>()

const toneClassMap: Record<NavBadgeTone, string> = {
  blue: 'bg-nav-blue text-nav-blue-foreground',
  purple: 'bg-nav-purple text-nav-purple-foreground',
  indigo: 'bg-nav-indigo text-nav-indigo-foreground',
  emerald: 'bg-nav-emerald text-nav-emerald-foreground',
  sky: 'bg-nav-sky text-nav-sky-foreground',
  cyan: 'bg-nav-cyan text-nav-cyan-foreground',
  amber: 'bg-nav-amber text-nav-amber-foreground',
  rose: 'bg-nav-rose text-nav-rose-foreground',
}
</script>

<template>
  <article
    class="flex flex-col justify-between gap-4 rounded-3xl border border-border/75 bg-card p-5 shadow-2xs"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="space-y-1">
        <p class="text-xs font-medium text-muted-foreground">
          {{ label }}
        </p>
        <p
          class="text-[28px] leading-9 font-medium tracking-tight text-foreground tabular-nums"
          :title="subvalue"
        >
          {{ value }}
        </p>
      </div>
      <span
        :class="
          cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            toneClassMap[tone]
          )
        "
      >
        <GoogleIcon :name="icon" :filled="Boolean(filled)" :size="20" />
      </span>
    </div>

    <div class="space-y-0.5 text-xs text-muted-foreground">
      <p v-if="subvalue" class="font-mono text-[11px] tabular-nums">
        {{ subvalue }}
      </p>
      <p class="truncate tabular-nums">
        {{ footnote }}
      </p>
    </div>
  </article>
</template>
