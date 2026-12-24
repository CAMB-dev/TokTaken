<script setup lang="ts">
import type { OrganizationMemberSummary } from '@toktaken/shared'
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
  <Dialog v-model:open="open">
    <DialogContent class="rounded-3xl sm:max-w-[440px]">
      <DialogHeader>
        <DialogTitle>移除组织成员</DialogTitle>
        <DialogDescription>
          确定要将 <strong class="font-medium text-foreground">{{ props.member?.displayName }}</strong>
          移出「{{ props.organizationName }}」吗？移除后对方将立即失去该组织的访问权限。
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
          取消
        </Button>
        <Button
          type="button"
          variant="destructive"
          class="rounded-full"
          :disabled="!props.member || isPending"
          @click="handleConfirm"
        >
          <GoogleIcon
            v-if="isPending"
            name="progress_activity"
            :size="18"
            class="animate-spin"
          />
          <span>{{ isPending ? '移除中…' : '确认移除' }}</span>
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
