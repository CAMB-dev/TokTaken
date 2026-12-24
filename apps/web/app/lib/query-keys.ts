import type { TelemetrySummaryQuery, TelemetryTimeSeriesQuery } from '@toktaken/shared'

/**
 * Centralized TanStack Query key factory.
 * Every query hook in `app/composables/queries/` MUST derive its key from here
 * to keep cache invalidation predictable across a large dashboard.
 */
export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    session: () => [...queryKeys.auth.all, 'session'] as const,
  },
  devices: {
    all: ['devices'] as const,
    list: (scopeKey?: string) => [...queryKeys.devices.all, 'list', scopeKey ?? 'default'] as const,
  },
  organizations: {
    all: ['organizations'] as const,
    list: () => [...queryKeys.organizations.all, 'list'] as const,
  },
  health: {
    all: ['health'] as const,
    status: () => [...queryKeys.health.all, 'status'] as const,
  },
  telemetry: {
    all: ['telemetry'] as const,
    summary: (query: TelemetrySummaryQuery) =>
      [...queryKeys.telemetry.all, 'summary', query] as const,
    timeSeries: (query: TelemetryTimeSeriesQuery) =>
      [...queryKeys.telemetry.all, 'time-series', query] as const,
  },
} as const
