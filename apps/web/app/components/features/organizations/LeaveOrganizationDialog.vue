<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { ref, watch } from 'vue'
import { useLeaveOrganizationMutation } from '~/composables/mutations/useOrganizationMemberMutations'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { formatOrganizationError } from '~/lib/organization-utils'

const open = defineModel<boolean>('open', { required: true })

const props = withDefaults(
  defineProps<{
    organization: OrganizationListItem
    canTransferOwnership?: boolean
  }>(),
  {
    canTransferOwnership: false,
  }
)

const emit = defineEmits<{
  openTransfer: []
}>()

const errorMessage = ref<string | null>(null)
const { activeScope, resetToPersonalScope } = useWorkspaceScope()
const { mutateAsync: leaveOrganization, isPending } = useLeaveOrganizationMutation()

watch(open, (isOpen) => {
  if (isOpen) {
    errorMessage.value = null
  }
})

function handleSwitchToTransfer() {
  open.value = false
  emit('openTransfer')
}

async function handleConfirmLeave() {
  errorMessage.value = null
  try {
    await leaveOrganization(props.organization.id)
    if (
      activeScope.value?.type === 'organization' &&
      activeScope.value.slug === props.organization.slug
    ) {
      await resetToPersonalScope()
    }
    open.value = false
    await navigateTo('/organizations')
  } catch (err) {
    errorMessage.value = formatOrganizationError(err, '退出组织失败，请稍后重试')
  }
}
</script>

<template>
  <AppDialog v-model:open="open" :title="organization.isOwner ? '先转让创建人身份' : '退出组织？'">
    <template #description>
      <template v-if="!organization.isOwner">
        退出后将无法查看「{{ organization.name }}」的成员和 Token 数据。
      </template>
      <template v-else-if="canTransferOwnership">
        你是「{{ organization.name }}」的创建人，转让给其他成员后才能退出。
      </template>
      <template v-else>
        你是「{{ organization.name }}」的创建人，也是唯一的成员。先邀请一位成员并转让给对方，才能退出。
      </template>
    </template>

    <InlineAlert v-if="errorMessage" class="mt-4">{{ errorMessage }}</InlineAlert>

    <div class="ds-modal__foot">
      <button type="button" class="ds-btn ds-btn--text" :disabled="isPending" @click="open = false">
        {{ organization.isOwner && !canTransferOwnership ? '关闭' : '取消' }}
      </button>
      <button
        v-if="organization.isOwner && canTransferOwnership"
        type="button"
        class="ds-btn ds-btn--filled"
        @click="handleSwitchToTransfer"
      >
        选择新创建人
      </button>
      <button
        v-else-if="!organization.isOwner"
        type="button"
        class="ds-btn ds-btn--filled ds-btn--error"
        :disabled="isPending"
        @click="handleConfirmLeave"
      >
        <SpinnerIcon v-if="isPending" />
        {{ isPending ? '退出中…' : '退出组织' }}
      </button>
    </div>
  </AppDialog>
</template>
