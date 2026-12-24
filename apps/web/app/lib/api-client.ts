import type { FetchOptions } from 'ofetch'

export function createApiClient(baseURL: string) {
  return $fetch.create({
    baseURL,
    headers: {
      Accept: 'application/json',
    },
  })
}

export function useApiClient() {
  const runtimeConfig = useRuntimeConfig()
  return createApiClient(runtimeConfig.public.apiBaseUrl)
}

export type ApiRequestOptions = FetchOptions<'json'>
