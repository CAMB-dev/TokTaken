<script setup lang="ts">
import { computed } from 'vue'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { useLogoutMutation } from '~/composables/mutations/useLogoutMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const { user } = useAuthSessionQuery()
const { mutate: logout, isPending: isLoggingOut } = useLogoutMutation()

const displayName = computed(() => user.value?.displayName ?? 'TokTaken 用户')
const contact = computed(() => user.value?.email ?? user.value?.phoneNumber ?? null)
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button type="button" class="ds-btn ds-btn--icon" aria-label="账号菜单" title="账号菜单">
        <EntityAvatar :name="displayName" :initials="user?.initials ?? 'TT'" :src="user?.avatarUrl" />
      </button>
    </DropdownMenuTrigger>

    <MenuPanel align="end" class="w-72">
      <div class="flex items-center gap-3 px-3 pt-1 pb-3">
        <EntityAvatar
          size="lg"
          :name="displayName"
          :initials="user?.initials ?? 'TT'"
          :src="user?.avatarUrl"
        />
        <div class="min-w-0">
          <p class="ds-title-s truncate">{{ displayName }}</p>
          <p v-if="contact" class="ds-micro truncate">{{ contact }}</p>
        </div>
      </div>
      <MenuDivider />
      <MenuItem icon="lock" label="安全性与登录" to="/security" />
      <MenuItem icon="devices" label="设备与密钥" to="/devices" />
      <MenuDivider />
      <MenuItem
        icon="logout"
        danger
        :label="isLoggingOut ? '正在退出…' : '退出登录'"
        :disabled="isLoggingOut"
        @select="logout()"
      />
    </MenuPanel>
  </DropdownMenu>
</template>
