<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { computed, nextTick, ref } from 'vue'
import { useUpdateProfileVisibilityMutation } from '~/composables/mutations/useUpdateProfileVisibilityMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useOwnPosterDialog } from '~/composables/shared/useOwnPosterDialog'

const emit = defineEmits<{
  close: []
}>()

const { user } = useAuthSessionQuery()
const { mutate: updateVisibility, isPending } = useUpdateProfileVisibilityMutation()
const { openOwnPosterDialog } = useOwnPosterDialog()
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

function handleOpenPoster() {
  emit('close')
  nextTick(() => {
    openOwnPosterDialog()
  })
}
</script>

<template>
  <div class="space-y-5">
    <SettingsGroup title="主页与分享">
      <SettingsRow
        title="允许公开访问"
        :description="
          isPublic
            ? '已同步参与公开排行榜，访客可通过专属链接浏览你的公开主页。'
            : '当前仅自己可见，不会出现在公开排行榜，外部访问将返回不存在。'
        "
      >
        <template #title-badge>
          <StatusBadge
            :tone="isPublic ? 'success' : 'neutral'"
            :label="isPublic ? '已公开' : '私密'"
          />
        </template>
        <template #trailing>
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
        </template>
      </SettingsRow>

      <SettingsRow v-if="isPublic && publicPath" title="专属公开链接">
        <template #trailing>
          <NuxtLink
            :to="publicPath"
            class="ds-btn ds-btn--text ds-btn--sm -my-1 -mr-2"
            @click="emit('close')"
          >
            <GoogleIcon name="open_in_new" :size="16" />
            <span>查看主页</span>
          </NuxtLink>
        </template>
        <template #below>
          <div class="flex items-center gap-2">
            <div
              class="min-w-0 flex-1 truncate rounded-[10px] bg-card px-3 py-2 text-[13px] text-foreground"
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
        </template>
      </SettingsRow>

      <SettingsRow
        title="分享图"
        :description="
          isPublic
            ? '生成包含个人数据与公开主页二维码的分享卡片。'
            : '不公开主页也能生成分享卡片，二维码将直接指向平台首页。'
        "
      >
        <template #trailing>
          <button
            type="button"
            class="ds-btn ds-btn--tonal ds-btn--sm"
            @click="handleOpenPoster"
          >
            <GoogleIcon name="qr_code_2" :size="17" />
            <span>生成分享图</span>
          </button>
        </template>
      </SettingsRow>
    </SettingsGroup>

    <p v-if="errorText" class="ds-micro px-1 text-destructive" role="alert">{{ errorText }}</p>

    <SettingsGroup title="可见范围">
      <SettingsRow
        align="start"
        title="公开展示"
        description="昵称与头像、Token 构成与缓存命中率、过去一年热力图、Agent 运行时长、常用模型/工具与推理强度。"
      >
        <template #leading>
          <span
            class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-(--ds-on-success)"
            aria-hidden="true"
          >
            <GoogleIcon name="visibility" :size="18" />
          </span>
        </template>
      </SettingsRow>

      <SettingsRow
        align="start"
        title="始终隐藏"
        description="预估费用金额、邮箱与手机号、设备名称与 IP、项目路径、单次请求记录与错误日志。"
      >
        <template #leading>
          <span
            class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground"
            aria-hidden="true"
          >
            <GoogleIcon name="visibility_off" :size="18" />
          </span>
        </template>
      </SettingsRow>
    </SettingsGroup>
  </div>
</template>
