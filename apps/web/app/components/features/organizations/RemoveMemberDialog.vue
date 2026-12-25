<script setup lang="ts">
import type { OrganizationMemberSummary } from '@toktaken/shared'
import { ref, watch } from 'vue'
import { useRemoveMemberMutation } from '~/composables/mutations/useOrganizationMemberMutations'
import { formatOrganizationError } from '~/lib/organization-utils'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  organizationId: number
  organizationName: string
  member: OrganizationMemberSummary | null
}>()

const errorMessage = ref<string | null>(null)
const { mutateAsync: removeMember, isPending } = useRemoveMemberMutation()

watch(open, (isOpen) => {
  if (isOpen) {
    errorMessage.value = null
  }
})

async function handleConfirm() {
  if (!props.member) return
  errorMessage.value = null
  try {
    await removeMember({
      organizationId: props.organizationId,
      userId: props.member.userId,
    })
    open.value = false
  } catch (err) {
    errorMessage.value = formatOrganizationError(err, '移除成员失败，请稍后重试')
  }
}
</script>

<template>
  <AppDialog v-model:open="open" :title="`移除${member ? `「${member.displayName}」` : '成员'}？`">
    <template #description>
      对方会立即失去「{{ organizationName }}」的访问权限，之后可以重新邀请。
    </template>

    <InlineAlert v-if="errorMessage" class="mt-4">{{ errorMessage }}</InlineAlert>

    <div class="ds-modal__foot">
      <button type="button" class="ds-btn ds-btn--text" :disabled="isPending" @click="open = false">
        取消
      </button>
      <button
        type="button"
        class="ds-btn ds-btn--filled ds-btn--error"
        :disabled="!member || isPending"
        @click="handleConfirm"
      >
        <SpinnerIcon v-if="isPending" />
        {{ isPending ? '移除中…' : '移除' }}
      </button>
    </div>
  </AppDialog>
</template>
