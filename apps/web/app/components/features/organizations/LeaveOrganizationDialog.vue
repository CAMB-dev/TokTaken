<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { ref, watch } from 'vue'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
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
  <Dialog v-model:open="open">
    <DialogContent class="rounded-3xl sm:max-w-[440px]">
      <DialogHeader>
        <DialogTitle>退出组织</DialogTitle>
        <DialogDescription v-if="props.organization.isOwner">
          您是「{{ props.organization.name }}」的创建人，创建人无法直接退出组织，请先将创建人身份转让给其他成员。
        </DialogDescription>
        <DialogDescription v-else>
          确定要退出「{{ props.organization.name }}」吗？退出后将无法再查看该组织的成员与 Token 分析视角。
        </DialogDescription>
      </DialogHeader>

      <Alert v-if="errorMessage" variant="destructive" class="rounded-2xl">
        <GoogleIcon name="error" :size="18" />
        <AlertDescription>{{ errorMessage }}</AlertDescription>
      </Alert>

      <DialogFooter class="gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          class="rounded-full"
          :disabled="isPending"
          @click="open = false"
        >
          {{ props.organization.isOwner ? '知道了' : '取消' }}
        </Button>

        <Button
          v-if="props.organization.isOwner && props.canTransferOwnership"
          type="button"
          class="rounded-full"
          @click="handleSwitchToTransfer"
        >
          <GoogleIcon name="swap_horiz" :size="18" />
          <span>去转让创建人</span>
        </Button>

        <Button
          v-else-if="!props.organization.isOwner"
          type="button"
          variant="destructive"
          class="rounded-full"
          :disabled="isPending"
          @click="handleConfirmLeave"
        >
          <GoogleIcon
            v-if="isPending"
            name="progress_activity"
            :size="18"
            class="animate-spin"
          />
          <span>{{ isPending ? '退出中…' : '确认退出' }}</span>
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
