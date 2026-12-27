<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useUpdateProfileVisibilityMutation } from '~/composables/mutations/useUpdateProfileVisibilityMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const open = defineModel<boolean>('open', { required: true })

const { user } = useAuthSessionQuery()
const { mutate: updateVisibility, isPending } = useUpdateProfileVisibilityMutation()
const { copy, copied } = useClipboard({ copiedDuring: 2000 })
const errorText = ref<string | null>(null)

const isPublic = computed(() => Boolean(user.value?.isPublic))
const publicPath = computed(() =>
  user.value?.personalSlug ? `/u/${user.value.personalSlug}` : null
)
const fullPublicUrl = computed(() => {
  if (!publicPath.value) return ''
  return import.meta.client ? `${window.location.origin}${publicPath.value}` : publicPath.value
})

function handleToggleVisibility() {
  if (isPending.value) return
  errorText.value = null
  updateVisibility(
    { isPublic: !isPublic.value },
    { onError: () => { errorText.value = '更新公开状态失败，请稍后重试。' } }
  )
}
</script>

<template>
  <AppDialog v-model:open="open" title="公开个人主页">
    <template #description>
      开启后，任何人可通过专属链接查看你的 Token 用量节律与模型偏好摘要。
    </template>

    <div class="mt-5 space-y-4">
      <div
        class="flex items-center justify-between gap-4 rounded-[16px] bg-(--md-sys-color-surface-container-low) p-4"
      >
        <div class="min-w-0 space-y-0.5">
          <div class="flex items-center gap-2">
            <p class="ds-title-s text-foreground">允许公开访问</p>
            <StatusBadge
              :tone="isPublic ? 'success' : 'neutral'"
              :label="isPublic ? '已公开' : '私密'"
            />
          </div>
          <p class="ds-micro text-muted-foreground">
            {{ isPublic ? '访问下方链接即可浏览你的公开数据名片。' : '当前仅自己可见，外部访问将返回不存在。' }}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          class="ds-switch"
          :aria-checked="isPublic ? 'true' : 'false'"
          aria-label="切换公开个人主页"
          :disabled="isPending"
          @click="handleToggleVisibility"
        >
          <span class="ds-switch__thumb" aria-hidden="true">
            <GoogleIcon v-if="isPublic" name="check" :size="15" />
          </span>
        </button>
      </div>

      <p v-if="errorText" class="ds-micro text-destructive" role="alert">{{ errorText }}</p>

      <div v-if="publicPath" class="space-y-2.5 rounded-[16px] border border-border/80 bg-card p-3.5">
        <div class="flex items-center justify-between gap-2">
          <span class="ds-micro text-muted-foreground">专属公开链接</span>
          <span v-if="!isPublic" class="ds-micro text-muted-foreground">开启后生效</span>
        </div>
        <div class="flex items-center gap-2">
          <div
            class="min-w-0 flex-1 truncate rounded-[10px] bg-(--md-sys-color-surface-container-low) px-3 py-2 text-[13px] text-foreground"
            :title="fullPublicUrl"
          >
            {{ fullPublicUrl }}
          </div>
          <button
            type="button"
            class="ds-btn ds-btn--tonal ds-btn--sm shrink-0"
            @click="fullPublicUrl && copy(fullPublicUrl)"
          >
            <GoogleIcon :name="copied ? 'check' : 'content_copy'" :size="16" />
            <span>{{ copied ? '已复制' : '复制' }}</span>
          </button>
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        <div class="rounded-[14px] bg-(--md-sys-color-surface-container-low) p-3.5">
          <div class="flex items-center gap-1.5 text-(--ds-on-success)">
            <GoogleIcon name="visibility" :size="16" />
            <span class="ds-label-l text-foreground">公开展示</span>
          </div>
          <p class="ds-micro mt-1.5 leading-relaxed text-muted-foreground">
            昵称与头像、Token 构成与缓存命中率、过去一年热力图、Agent 运行时长、常用模型/工具与推理强度。
          </p>
        </div>

        <div class="rounded-[14px] bg-(--md-sys-color-surface-container-low) p-3.5">
          <div class="flex items-center gap-1.5 text-muted-foreground">
            <GoogleIcon name="visibility_off" :size="16" />
            <span class="ds-label-l text-foreground">始终隐藏</span>
          </div>
          <p class="ds-micro mt-1.5 leading-relaxed text-muted-foreground">
            预估费用金额、邮箱与手机号、设备名称与 IP、项目路径、单次请求记录与错误日志。
          </p>
        </div>
      </div>

      <div class="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div v-if="isPublic && publicPath" class="flex flex-wrap items-center gap-1">
          <NuxtLink
            :to="`${publicPath}?poster=1`"
            class="ds-btn ds-btn--tonal ds-btn--sm"
            @click="open = false"
          >
            <GoogleIcon name="qr_code_2" :size="17" />
            <span>生成 2:3 分享图</span>
          </NuxtLink>
          <NuxtLink
            :to="publicPath"
            class="ds-btn ds-btn--text ds-btn--sm"
            @click="open = false"
          >
            <GoogleIcon name="open_in_new" :size="17" />
            <span>查看主页</span>
          </NuxtLink>
        </div>
        <span v-else />

        <button type="button" class="ds-btn ds-btn--filled" @click="open = false">完成</button>
      </div>
    </div>
  </AppDialog>
</template>
