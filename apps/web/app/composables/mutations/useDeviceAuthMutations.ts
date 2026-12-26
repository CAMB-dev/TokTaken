import type { ApproveDeviceAuthSessionRequest } from '@toktaken/shared'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { deviceAuthService } from '~/services/device-auth.service'

export function useApproveDeviceAuthMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: { token: string; payload: ApproveDeviceAuthSessionRequest }) =>
      deviceAuthService.approveSession(input.token, input.payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.devices.all })
    },
  })
}

export function useDenyDeviceAuthMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (token: string) => deviceAuthService.denySession(token),
    onSuccess: async (_data, token) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.deviceAuth.preview(token) })
    },
  })
}
