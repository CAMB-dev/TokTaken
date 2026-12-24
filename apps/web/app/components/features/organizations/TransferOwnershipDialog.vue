<script setup lang="ts">
import type { OrganizationMemberSummary } from '@toktaken/shared'
import { computed, ref, watch } from 'vue'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { useTransferOwnershipMutation } from '~/composables/mutations/useOrganizationMemberMutations'
import { formatOrganizationError, getOrganizationRoleLabel } from '~/lib/organization-utils'
import { cn } from '~/lib/utils'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  organizationId: number
  organizationName: string
  candidates: OrganizationMemberSummary[]
  initialTarget?: OrganizationMemberSummary | null
}>()

const selectedUserId = ref<number | null>(null)
const errorMessage = ref<string | null>(null)
const { mutateAsync: transferOwnership, isPending } = useTransferOwnershipMutation()

watch(
  () => [open.value, props.initialTarget?.userId] as const,
  ([isOpen, initialId]) => {
    if (isOpen) {
      errorMessage.value = null
      selectedUserId.value = initialId ?? props.candidates[0]?.userId ?? null
    }
  }
)

const selectedMember = computed(
  () => props.candidates.find((member) => member.userId === selectedUserId.value) ?? null
)

async function handleConfirm() {
  if (!selectedUserId.value) return
  errorMessage.value = null
  try {
    await transferOwnership({
      organizationId: props.organizationId,
      payload: { targetUserId: selectedUserId.value },
    })
    open.value = false
  } catch (err) {
    errorMessage.value = formatOrganizationError(err, '转让创建人身份失败，请稍后重试')
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="rounded-3xl sm:max-w-[460px]">
      <DialogHeader>
        <DialogTitle>转让创建人身份</DialogTitle>
        <DialogDescription>
          将组织「{{ props.organizationName }}」的创建人身份转让给其他成员。
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-4">
        <Alert class="rounded-2xl border-border bg-muted/60">
          <GoogleIcon name="swap_horiz" :size="18" class="text-primary" />
          <AlertDescription class="text-xs leading-relaxed text-foreground">
            转让后对方将成为新的创建人，您会自动降为管理员。此操作不可撤销，除非新创建人再次转回给您。
          </AlertDescription>
        </Alert>

        <Alert v-if="errorMessage" variant="destructive" class="rounded-2xl">
          <GoogleIcon name="error" :size="18" />
          <AlertDescription>{{ errorMessage }}</AlertDescription>
        </Alert>

        <div v-if="props.candidates.length > 0" class="max-h-56 space-y-2 overflow-y-auto pr-1">
          <button
            v-for="member in props.candidates"
            :key="member.userId"
            type="button"
            :class="
              cn(
                'flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors',
                selectedUserId === member.userId
                  ? 'border-primary bg-sidebar-accent/40'
                  : 'border-border/80 bg-background/60 hover:bg-background'
              )
            "
            @click="selectedUserId = member.userId"
          >
            <div class="flex min-w-0 items-center gap-3">
              <Avatar class="size-9 shrink-0">
                <AvatarImage v-if="member.avatarUrl" :src="member.avatarUrl" :alt="member.displayName" />
                <AvatarFallback class="bg-nav-blue text-xs font-medium text-nav-blue-foreground">
                  {{ member.initials }}
                </AvatarFallback>
              </Avatar>
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-foreground">{{ member.displayName }}</p>
                <p class="truncate text-xs text-muted-foreground">
                  {{ getOrganizationRoleLabel(member.role) }} · {{ member.email ?? member.phoneNumber ?? '已验证成员' }}
                </p>
              </div>
            </div>
            <GoogleIcon
              v-if="selectedUserId === member.userId"
              name="check_circle"
              :size="20"
              filled
              class="text-primary"
            />
          </button>
        </div>

        <p v-else class="text-sm text-muted-foreground">
          当前没有其他成员可接收创建人身份，请先通过邀请链接邀请至少一位成员加入组织。
        </p>
      </div>

      <DialogFooter class="gap-2 pt-2">
        <Button type="button" variant="outline" class="rounded-full" :disabled="isPending" @click="open = false">
          取消
        </Button>
        <Button type="button" class="rounded-full" :disabled="!selectedMember || isPending" @click="handleConfirm">
          <GoogleIcon v-if="isPending" name="progress_activity" :size="18" class="animate-spin" />
          <span>{{ isPending ? '转让中…' : '确认转让' }}</span>
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
