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
import { usePublicProfileDialog } from '~/composables/shared/usePublicProfileDialog'
import { useSecurityDialog } from '~/composables/shared/useSecurityDialog'

const { user } = useAuthSessionQuery()
const { mutate: logout, isPending: isLoggingOut } = useLogoutMutation()
const { openSecurityDialog } = useSecurityDialog()
const { openPublicProfileDialog } = usePublicProfileDialog()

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
        <DropdownMenuItem as-child @select="openPublicProfileDialog()">
          <button type="button" class="ds-account-menu__item">
            <span class="ds-account-menu__icon">
              <GoogleIcon name="public" :size="20" />
            </span>
            <span class="ds-account-menu__label ds-label-l truncate">公开个人主页</span>
            <StatusBadge
              v-if="user?.isPublic"
              tone="success"
              label="已公开"
              class="shrink-0"
            />
            <GoogleIcon name="chevron_right" :size="18" class="ds-account-menu__chevron" />
          </button>
        </DropdownMenuItem>
        <DropdownMenuItem as-child>
          <NuxtLink to="/leaderboard" class="ds-account-menu__item">
            <span class="ds-account-menu__icon">
              <GoogleIcon name="leaderboard" :size="20" />
            </span>
            <span class="ds-account-menu__label ds-label-l truncate">公开排行榜</span>
            <GoogleIcon name="chevron_right" :size="18" class="ds-account-menu__chevron" />
          </NuxtLink>
        </DropdownMenuItem>
        <DropdownMenuItem as-child @select="openSecurityDialog()">
          <button type="button" class="ds-account-menu__item">
            <span class="ds-account-menu__icon">
              <GoogleIcon name="lock" :size="20" />
            </span>
            <span class="ds-account-menu__label ds-label-l truncate">安全性与登录</span>
            <GoogleIcon name="chevron_right" :size="18" class="ds-account-menu__chevron" />
          </button>
        </DropdownMenuItem>
        <DropdownMenuItem as-child>
          <NuxtLink to="/devices" class="ds-account-menu__item">
            <span class="ds-account-menu__icon">
              <GoogleIcon name="devices" :size="20" />
            </span>
            <span class="ds-account-menu__label ds-label-l truncate">设备与密钥</span>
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
