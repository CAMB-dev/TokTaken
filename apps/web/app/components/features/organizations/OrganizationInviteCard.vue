<script setup lang="ts">
import { computed, ref } from 'vue'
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
    actionError.value = '无法自动复制到剪贴板，请手动选中链接复制'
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
  <SectionPanel title="邀请链接" description="通过链接加入的人默认是成员">
    <div v-if="isPending" class="space-y-3" aria-busy="true">
      <div class="ds-skeleton h-10" />
      <div class="ds-skeleton h-4 w-40" />
    </div>

    <InlineAlert v-else-if="isError">
      {{ formatOrganizationError(error, '无法获取邀请链接') }}
      <template #action>
        <button type="button" class="ds-btn ds-btn--text ds-btn--sm" @click="refetch()">重试</button>
      </template>
    </InlineAlert>

    <div v-else-if="data" class="space-y-4">
      <InlineAlert v-if="actionError">{{ actionError }}</InlineAlert>
      <input
        :value="shareableUrl"
        readonly
        class="ds-input"
        aria-label="组织邀请链接"
        @focus="($event.target as HTMLInputElement)?.select()"
      >
      <div class="flex flex-wrap gap-2">
        <button type="button" class="ds-btn ds-btn--tonal" @click="handleCopy">
          <GoogleIcon :name="copied ? 'check' : 'content_copy'" :size="18" />
          {{ copied ? '已复制' : '复制链接' }}
        </button>
        <button
          type="button"
          class="ds-btn ds-btn--text"
          title="重置后旧链接立即失效"
          :disabled="isResetting"
          @click="handleReset"
        >
          <SpinnerIcon v-if="isResetting" />
          <GoogleIcon v-else name="refresh" :size="18" />
          {{ isResetting ? '重置中…' : '重置链接' }}
        </button>
      </div>
      <dl class="ds-kv ds-num">
        <dt>有效期至</dt>
        <dd>{{ expiresAtLabel }}</dd>
        <dt>已使用</dt>
        <dd>{{ data.useCount }} 次</dd>
      </dl>
    </div>
  </SectionPanel>
</template>
