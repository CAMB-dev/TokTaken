<script setup lang="ts">
import type { AuthProviderDescriptor } from '@toktaken/shared'
import { computed } from 'vue'
import { Badge } from '~/components/ui/badge'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    provider: AuthProviderDescriptor
    loading?: boolean
    disabled?: boolean
  }>(),
  {
    loading: false,
    disabled: false,
  }
)

const emit = defineEmits<{
  select: [provider: AuthProviderDescriptor]
}>()

const displayTitle = computed(() => {
  if (props.provider.id === 'github') return '使用 GitHub 登录'
  if (props.provider.id === 'logto') return '手机号登录'
  return props.provider.label
})

const displaySubtitle = computed(() => {
  if (!props.provider.enabled) return '服务端尚未启用此登录通道'
  if (props.provider.id === 'github') return '适合开发者与组织协作成员'
  if (props.provider.id === 'logto') return '通过 Logto 短信验证码快速登录'
  return props.provider.description
})

const isInteractive = computed(() => props.provider.enabled && !props.disabled && !props.loading)
</script>

<template>
  <button
    type="button"
    :disabled="!isInteractive"
    :class="
      cn(
        'group flex w-full items-center gap-3.5 rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition-all',
        isInteractive
          ? 'cursor-pointer hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          : 'cursor-not-allowed opacity-60'
      )
    "
    @click="emit('select', provider)"
  >
    <span
      :class="
        cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full',
          provider.id === 'github'
            ? 'bg-secondary text-foreground'
            : 'bg-nav-sky text-nav-sky-foreground'
        )
      "
    >
      <svg
        v-if="provider.id === 'github'"
        viewBox="0 0 24 24"
        class="size-5 fill-current"
        aria-hidden="true"
      >
        <path
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
        />
      </svg>
      <GoogleIcon v-else name="smartphone" :size="20" />
    </span>

    <span class="min-w-0 flex-1">
      <span class="flex items-center gap-2">
        <span class="truncate text-sm font-medium text-foreground">{{ displayTitle }}</span>
        <Badge v-if="!provider.enabled" variant="secondary" class="text-[11px]">未配置</Badge>
      </span>
      <span class="mt-0.5 block truncate text-xs text-muted-foreground">
        {{ displaySubtitle }}
      </span>
    </span>

    <GoogleIcon
      v-if="loading"
      name="progress_activity"
      :size="18"
      class="animate-spin text-primary"
    />
    <GoogleIcon
      v-else-if="provider.enabled"
      name="arrow_forward"
      :size="18"
      class="text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
    />
  </button>
</template>
