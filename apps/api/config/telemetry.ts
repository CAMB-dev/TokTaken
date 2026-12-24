import env from '#start/env'
import type { TelemetryStoreDriverName } from '@toktaken/shared'

export interface PostgresTelemetryDriverConfig {
  /** Lucid database connection name used by the PostgreSQL telemetry driver */
  connection: string
  /** Table name storing canonical token telemetry events */
  eventsTable: string
  /** Whether TimescaleDB hypertable optimizations may be used when installed */
  enableTimescaleExtensions: boolean
}

export interface DorisTelemetryDriverConfig {
  /** Apache Doris FE HTTP endpoint used for high-throughput Stream Load ingestion */
  feHttpUrl?: string
  /** Apache Doris FE MySQL protocol host used for OLAP analytical queries */
  mysqlHost?: string
  /** Apache Doris FE MySQL protocol port (default 9030) */
  mysqlPort: number
  user?: string
  password?: string
  database: string
  eventsTable: string
}

export interface TelemetryConfig {
  default: TelemetryStoreDriverName
  drivers: {
    postgres: PostgresTelemetryDriverConfig
    doris: DorisTelemetryDriverConfig
  }
}

const telemetryConfig: TelemetryConfig = {
  default: env.get('TELEMETRY_STORE_DRIVER') ?? 'postgres',

  drivers: {
    postgres: {
      connection: 'pg',
      eventsTable: 'telemetry_events',
      enableTimescaleExtensions: true,
    },

    doris: {
      feHttpUrl: env.get('DORIS_FE_HTTP_URL'),
      mysqlHost: env.get('DORIS_MYSQL_HOST'),
      mysqlPort: env.get('DORIS_MYSQL_PORT') ?? 9030,
      user: env.get('DORIS_USER'),
      password: env.get('DORIS_PASSWORD')?.release(),
      database: env.get('DORIS_DATABASE') ?? 'toktaken_telemetry',
      eventsTable: 'telemetry_events',
    },
  },
}

export default telemetryConfig
