<script setup lang="ts">
import type { OrganizationMemberSummary } from '@toktaken/shared'
import { computed, ref, watch } from 'vue'
import { useTransferOwnershipMutation } from '~/composables/mutations/useOrganizationMemberMutations'
import { formatOrganizationError, getOrganizationRoleLabel } from '~/lib/organization-utils'
import { toneForId } from '~/lib/tones'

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
  <AppDialog v-model:open="open" title="转让创建人身份">
    <template #description>
      转让「{{ organizationName }}」后你会变为管理员，只有新创建人能再转回给你。
    </template>

    <InlineAlert v-if="errorMessage" class="mt-4">{{ errorMessage }}</InlineAlert>

    <div
      v-if="candidates.length > 0"
      class="ds-list mt-5 max-h-64 overflow-y-auto rounded-lg"
      role="radiogroup"
      aria-label="新创建人"
    >
      <label
        v-for="member in candidates"
        :key="member.userId"
        :class="['ds-list__item cursor-pointer', selectedUserId === member.userId && 'is-selected']"
      >
        <input
          v-model="selectedUserId"
          type="radio"
          name="transfer-target"
          class="ds-radio"
          :value="member.userId"
        >
        <EntityAvatar
          :name="member.displayName"
          :initials="member.initials"
          :src="member.avatarUrl"
          :tone="toneForId(member.userId)"
        />
        <span class="ds-list__body">
          <span class="ds-title-s block truncate">{{ member.displayName }}</span>
          <span class="ds-micro block truncate">
            {{ getOrganizationRoleLabel(member.role) }} · {{ member.email ?? member.phoneNumber ?? '—' }}
          </span>
        </span>
      </label>
    </div>
    <InlineAlert v-else tone="info" class="mt-5">还没有其他成员，先用邀请链接添加一位。</InlineAlert>

    <div class="ds-modal__foot">
      <button type="button" class="ds-btn ds-btn--text" :disabled="isPending" @click="open = false">
        取消
      </button>
      <button
        type="button"
        class="ds-btn ds-btn--filled"
        :disabled="!selectedMember || isPending"
        @click="handleConfirm"
      >
        <SpinnerIcon v-if="isPending" />
        {{ isPending ? '转让中…' : '转让' }}
      </button>
    </div>
  </AppDialog>
</template>
