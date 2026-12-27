import type {
  AuthSessionResponse,
  UpdateProfileVisibilityRequest,
  UpdateProfileVisibilityResponse,
} from '@toktaken/shared'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { queryKeys } from '~/lib/query-keys'
import { authService } from '~/services/auth.service'

export function useUpdateProfileVisibilityMutation() {
  const queryClient = useQueryClient()

  return useMutation<UpdateProfileVisibilityResponse, Error, UpdateProfileVisibilityRequest>({
    mutationFn: (payload) => authService.updateProfileVisibility(payload),
    onSuccess: async (result) => {
      queryClient.setQueryData<AuthSessionResponse>(queryKeys.auth.session(), (prev) => {
        if (!prev?.user) return prev
        return {
          ...prev,
          user: {
            ...prev.user,
            isPublic: result.isPublic,
            personalSlug: result.personalSlug ?? prev.user.personalSlug,
          },
        }
      })

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.publicProfile.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.publicLeaderboard.all }),
      ])
    },
  })
}
