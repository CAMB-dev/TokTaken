import type { DeviceKind, DeviceSummary } from './device.js'

export const DEVICE_AUTH_ROUTE_PREFIX = '/authorize/device'
export const DEVICE_AUTH_CODE_PREFIX = 'tt_auth_'
export const DEVICE_AUTH_POLL_TOKEN_PREFIX = 'tt_poll_'
export const DEVICE_AUTH_DEFAULT_POLL_INTERVAL_MS = 2000

export function getDeviceAuthPath(token: string): string {
  return `${DEVICE_AUTH_ROUTE_PREFIX}/${encodeURIComponent(token)}`
}

export type DeviceAuthSessionStatus =
  | 'pending'
  | 'approved'
  | 'denied'
  | 'exchanged'
  | 'expired'

export interface CreateDeviceAuthSessionRequest {
  /** Suggested device name inferred by the client (e.g. local hostname) */
  suggestedName?: string | null
  /** Suggested device kind inferred by the client OS */
  suggestedKind?: DeviceKind
  /** PKCE S256 challenge = base64url(sha256(codeVerifier)) */
  codeChallenge: string
  /** Optional client descriptor (e.g. "toktaken-cli/0.1.0") */
  clientName?: string | null
}

export interface CreateDeviceAuthSessionResponse {
  sessionToken: string
  /** Secret polling credential returned only to the initiating CLI (never placed in authorizeUrl) */
  pollToken: string
  /** Recommended polling interval in milliseconds (default 2000) */
  pollIntervalMs: number
  authorizePath: string
  authorizeUrl: string
  expiresAt: string
}

export interface DeviceAuthSessionPreviewResponse {
  status: DeviceAuthSessionStatus | 'invalid'
  suggestedName: string | null
  suggestedKind: DeviceKind
  clientName: string | null
  expiresAt: string | null
  deviceName: string | null
}

export interface ApproveDeviceAuthSessionRequest {
  name: string
  kind: DeviceKind
  description?: string | null
}

export interface ApproveDeviceAuthSessionResponse {
  device: DeviceSummary
  /** Real persistent device key ("tt_dev_...") held only in browser memory for the subtle fallback "复制凭证" link */
  deviceKey: string
  /** Legacy one-time authorization code retained for backward compatibility with older CLIs */
  authorizationCode: string
  /** Expiration timestamp for exchanging the authorization code */
  codeExpiresAt: string
}

export interface DenyDeviceAuthSessionResponse {
  status: 'denied'
}

export interface PollDeviceAuthSessionRequest {
  pollToken: string
  codeVerifier: string
}

export type PollDeviceAuthSessionResponse =
  | {
      status: 'pending'
      expiresAt: string
      pollIntervalMs: number
    }
  | {
      status: 'approved'
      device: DeviceSummary
      deviceKey: string
    }
  | {
      status: 'denied' | 'expired' | 'exchanged'
    }

export interface ExchangeDeviceAuthCodeRequest {
  sessionToken: string
  authorizationCode: string
  codeVerifier: string
}

export interface ExchangeDeviceAuthCodeResponse {
  device: DeviceSummary
  /** Real persistent device key ("tt_dev_...") saved on the client machine */
  deviceKey: string
}
