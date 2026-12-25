<script setup lang="ts">
import { NuxtLink } from '#components'
import { computed } from 'vue'
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { useLogoutMutation } from '~/composables/mutations/useLogoutMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const { user } = useAuthSessionQuery()
const { mutate: logout, isPending: isLoggingOut } = useLogoutMutation()

const displayName = computed(() => user.value?.displayName ?? 'TokTaken 用户')
const contact = computed(() => user.value?.email ?? user.value?.phoneNumber ?? null)

const accountLinks = [
  { to: '/security', icon: 'lock', label: '安全性与登录' },
  { to: '/devices', icon: 'devices', label: '设备与密钥' },
] as const
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button type="button" class="ds-btn ds-btn--icon" aria-label="账号菜单" title="账号菜单">
        <EntityAvatar :name="displayName" :initials="user?.initials ?? 'TT'" :src="user?.avatarUrl" />
      </button>
    </DropdownMenuTrigger>

    <MenuPanel
      align="end"
      class="ds-account-menu w-[304px] max-w-[calc(100vw-24px)] rounded-[22px] bg-(--md-sys-color-surface-container-lowest) p-2 shadow-(--ds-elevation-popover)"
    >
      <div class="ds-account-menu__head">
        <EntityAvatar
          size="lg"
          :name="displayName"
          :initials="user?.initials ?? 'TT'"
          :src="user?.avatarUrl"
        />
        <div class="ds-account-menu__identity">
          <p class="ds-title-s truncate">{{ displayName }}</p>
          <p v-if="contact" class="ds-micro truncate">{{ contact }}</p>
        </div>
      </div>

      <div class="ds-account-menu__list">
        <DropdownMenuItem v-for="item in accountLinks" :key="item.to" as-child>
          <NuxtLink :to="item.to" class="ds-account-menu__item">
            <span class="ds-account-menu__icon">
              <GoogleIcon :name="item.icon" :size="20" />
            </span>
            <span class="ds-account-menu__label ds-label-l truncate">{{ item.label }}</span>
            <GoogleIcon name="chevron_right" :size="18" class="ds-account-menu__chevron" />
          </NuxtLink>
        </DropdownMenuItem>
      </div>

      <div class="ds-account-menu__foot">
        <DropdownMenuItem
          as-child
          variant="destructive"
          :disabled="isLoggingOut"
          @select="logout()"
        >
          <button
            type="button"
            :disabled="isLoggingOut"
            class="ds-btn ds-btn--text ds-btn--sm ds-btn--error ds-account-menu__logout"
          >
            <GoogleIcon name="logout" :size="18" />
            <span>{{ isLoggingOut ? '正在退出…' : '退出登录' }}</span>
          </button>
        </DropdownMenuItem>
      </div>
    </MenuPanel>
  </DropdownMenu>
</template>
