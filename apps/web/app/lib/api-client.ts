import type { FetchOptions } from 'ofetch'

export function createApiClient(baseURL: string, scopeHeader?: string) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (scopeHeader) {
    headers['X-TokTaken-Scope'] = scopeHeader
  }

  return $fetch.create({
    baseURL,
    credentials: 'include',
    headers,
  })
}

export function useApiClient(scopeHeader?: string) {
  const runtimeConfig = useRuntimeConfig()
  return createApiClient(runtimeConfig.public.apiBaseUrl, scopeHeader)
}

export type ApiRequestOptions = FetchOptions<'json'>
