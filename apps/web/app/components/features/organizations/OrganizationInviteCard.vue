<script setup lang="ts">
import { computed, ref } from 'vue'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Skeleton } from '~/components/ui/skeleton'
import { useResetInviteLinkMutation } from '~/composables/mutations/useResetInviteLinkMutation'
import { useOrganizationInviteLinkQuery } from '~/composables/queries/useOrganizationInviteLinkQuery'
import { formatOrganizationError, formatZhDateTime } from '~/lib/organization-utils'

const props = defineProps<{
  organizationId: number
}>()

const copied = ref(false)
const actionError = ref<string | null>(null)

const { data, isPending, isError, error, refetch } = useOrganizationInviteLinkQuery(
  () => props.organizationId
)
const { mutateAsync: resetInviteLink, isPending: isResetting } = useResetInviteLinkMutation()

const shareableUrl = computed(() => {
  if (!data.value) return ''
  if (data.value.inviteUrl) return data.value.inviteUrl
  if (typeof window !== 'undefined' && data.value.invitePath) {
    return `${window.location.origin}${data.value.invitePath}`
  }
  return data.value.invitePath
})

const expiresAtLabel = computed(() => formatZhDateTime(data.value?.expiresAt) ?? '长期有效')

async function handleCopy() {
  if (!shareableUrl.value) return
  actionError.value = null
  try {
    await navigator.clipboard.writeText(shareableUrl.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    actionError.value = '无法自动复制到剪贴板，请手动选中上方链接复制'
  }
}

async function handleReset() {
  actionError.value = null
  try {
    await resetInviteLink(props.organizationId)
    copied.value = false
  } catch (err) {
    actionError.value = formatOrganizationError(err, '重置邀请链接失败，请稍后重试')
  }
}
</script>

<template>
  <SectionPanel
    title="成员邀请链接"
    description="将下方链接分享给协作者，对方登录并确认同意后即可加入本组织（默认角色：成员）。"
  >
    <div v-if="isPending" class="space-y-3">
      <Skeleton class="h-10 w-full rounded-full" />
      <Skeleton class="h-4 w-56 rounded-full" />
    </div>

    <Alert v-else-if="isError" variant="destructive" class="rounded-2xl">
      <GoogleIcon name="error" :size="18" />
      <AlertDescription class="flex items-center justify-between gap-3">
        <span>{{ formatOrganizationError(error, '无法获取邀请链接') }}</span>
        <Button variant="outline" size="sm" class="rounded-full" @click="refetch()">重试</Button>
      </AlertDescription>
    </Alert>

    <div v-else-if="data" class="space-y-3.5">
      <Alert v-if="actionError" variant="destructive" class="rounded-2xl">
        <GoogleIcon name="error" :size="18" />
        <AlertDescription>{{ actionError }}</AlertDescription>
      </Alert>

      <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div class="relative flex-1">
          <GoogleIcon
            name="link"
            :size="18"
            class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            :model-value="shareableUrl"
            readonly
            class="h-10 rounded-full bg-background/70 pr-4 pl-10 font-mono text-xs text-foreground"
            aria-label="组织邀请链接"
            @focus="($event.target as HTMLInputElement)?.select()"
          />
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <Button size="sm" class="h-10 rounded-full px-4" @click="handleCopy">
            <GoogleIcon :name="copied ? 'check' : 'content_copy'" :size="17" />
            <span>{{ copied ? '已复制' : '复制邀请链接' }}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            class="h-10 rounded-full px-4"
            :disabled="isResetting"
            @click="handleReset"
          >
            <GoogleIcon
              :name="isResetting ? 'progress_activity' : 'refresh'"
              :size="17"
              :class="isResetting ? 'animate-spin' : ''"
            />
            <span>{{ isResetting ? '重置中…' : '重置链接' }}</span>
          </Button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span class="tabular-nums">有效期至：{{ expiresAtLabel }}</span>
        <span aria-hidden="true">·</span>
        <span class="tabular-nums">已使用 {{ data.useCount }} 次</span>
        <span aria-hidden="true">·</span>
        <span>重置后旧链接将立即失效</span>
      </div>
    </div>
  </SectionPanel>
</template>
