import { createHash, randomBytes } from 'node:crypto'
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  CreateDeviceAuthSessionRequest,
  CreateDeviceAuthSessionResponse,
  DeviceKind,
  ExchangeDeviceAuthCodeRequest,
  ExchangeDeviceAuthCodeResponse,
  PollDeviceAuthSessionRequest,
  PollDeviceAuthSessionResponse,
} from '@toktaken/shared'

export interface PkcePair {
  codeVerifier: string
  codeChallenge: string
}

export class DeviceAuthHttpError extends Error {
  readonly status: number
  readonly code: string

  constructor(options: { message: string; status: number; code?: string }) {
    super(options.message)
    this.name = 'DeviceAuthHttpError'
    this.status = options.status
    this.code = options.code ?? `HTTP_${options.status}`
  }
}

export interface TokTakenDeviceAuthClientOptions {
  apiUrl: string
  timeoutMs?: number
  fetchImpl?: typeof fetch
}

export function generatePkcePair(): PkcePair {
  const codeVerifier = randomBytes(32).toString('base64url')
  const codeChallenge = createHash('sha256').update(codeVerifier, 'utf8').digest('base64url')
  return { codeVerifier, codeChallenge }
}

export function inferLocalDeviceKind(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env
): DeviceKind {
  if (platform === 'darwin') return 'mac'
  if (platform === 'win32') return 'desktop'
  if (platform === 'linux') {
    if (env.DISPLAY || env.WAYLAND_DISPLAY) {
      return 'desktop'
    }
    return 'server'
  }
  return 'other'
}

export class TokTakenDeviceAuthClient {
  private readonly apiUrl: string
  private readonly timeoutMs: number
  private readonly fetchImpl: typeof fetch

  constructor(options: TokTakenDeviceAuthClientOptions) {
    this.apiUrl = options.apiUrl.replace(/\/+$/, '')
    this.timeoutMs = options.timeoutMs ?? 10_000
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
  }

  async createSession(
    payload: CreateDeviceAuthSessionRequest
  ): Promise<CreateDeviceAuthSessionResponse> {
    return this.postJson<CreateDeviceAuthSessionResponse>('/api/v1/device-auth/sessions', payload)
  }

  async pollSession(
    payload: PollDeviceAuthSessionRequest
  ): Promise<PollDeviceAuthSessionResponse> {
    return this.postJson<PollDeviceAuthSessionResponse>('/api/v1/device-auth/poll', payload)
  }

  async exchangeCode(
    payload: ExchangeDeviceAuthCodeRequest
  ): Promise<ExchangeDeviceAuthCodeResponse> {
    return this.postJson<ExchangeDeviceAuthCodeResponse>('/api/v1/device-auth/exchange', payload)
  }

  private async postJson<TResponse>(pathname: string, payload: unknown): Promise<TResponse> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)

    try {
      const response = await this.fetchImpl(`${this.apiUrl}${pathname}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': 'toktaken-harness-reporter/0.2.0',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })

      const text = await response.text()
      const parsed = safeJsonParse(text)

      if (!response.ok) {
        const apiErr = (parsed as ApiErrorResponse | null)?.error
        throw new DeviceAuthHttpError({
          message: apiErr?.message || `HTTP ${response.status} from ${pathname}`,
          status: response.status,
          code: apiErr?.code ?? `HTTP_${response.status}`,
        })
      }

      const success = parsed as ApiSuccessResponse<TResponse> | null
      if (!success?.data) {
        throw new DeviceAuthHttpError({
          message: `Unexpected empty response from ${pathname}`,
          status: response.status,
          code: 'E_INVALID_RESPONSE',
        })
      }

      return success.data
    } catch (error) {
      if (error instanceof DeviceAuthHttpError) {
        throw error
      }
      const message = error instanceof Error ? error.message : String(error)
      throw new DeviceAuthHttpError({
        message: `Network error calling ${pathname}: ${message}`,
        status: 0,
        code: 'E_NETWORK_ERROR',
      })
    } finally {
      clearTimeout(timer)
    }
  }
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}
