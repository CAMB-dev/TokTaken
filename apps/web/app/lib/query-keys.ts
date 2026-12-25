import type {
  OrganizationAnalyticsQueryParams,
  PersonalAnalyticsQueryParams,
  TelemetrySummaryQuery,
  TelemetryTimeSeriesQuery,
} from '@toktaken/shared'

/**
 * Centralized TanStack Query key factory.
 * Every query hook in `app/composables/queries/` MUST derive its key from here
 * to keep cache invalidation predictable across a large dashboard.
 */
export const queryKeys = {
  analytics: {
    all: ['analytics'] as const,
    personal: (params: PersonalAnalyticsQueryParams) =>
      [...queryKeys.analytics.all, 'personal', params] as const,
    organization: (organizationId: number, params: OrganizationAnalyticsQueryParams) =>
      [...queryKeys.analytics.all, 'organization', organizationId, params] as const,
  },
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
    detail: (id: number) => [...queryKeys.organizations.all, 'detail', id] as const,
    inviteLink: (id: number) => [...queryKeys.organizations.all, 'invite-link', id] as const,
  },
  invitations: {
    all: ['invitations'] as const,
    preview: (token: string) => [...queryKeys.invitations.all, 'preview', token] as const,
  },
  telemetry: {
    all: ['telemetry'] as const,
    summary: (query: TelemetrySummaryQuery) =>
      [...queryKeys.telemetry.all, 'summary', query] as const,
    timeSeries: (query: TelemetryTimeSeriesQuery) =>
      [...queryKeys.telemetry.all, 'time-series', query] as const,
  },
} as const
