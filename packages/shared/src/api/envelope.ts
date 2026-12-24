export interface ApiSuccessResponse<T> {
  data: T
  meta?: Record<string, unknown>
}

export interface ApiErrorDetail {
  field?: string
  message: string
  rule?: string
}

export interface ApiErrorResponse {
  error: {
    code: string
    message: string
    details?: ApiErrorDetail[]
    requestId?: string
  }
}

export interface PaginationMeta {
  page: number
  perPage: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
}

export interface HealthDependencyStatus {
  status: 'up' | 'down' | 'degraded'
  driver: string
  latencyMs?: number
  message?: string
}

export interface HealthStatusResponse {
  service: 'toktaken-api'
  status: 'ok' | 'degraded'
  timestamp: string
  telemetryDriver: string
  dependencies: {
    database: HealthDependencyStatus
    telemetryStore: HealthDependencyStatus
  }
}
