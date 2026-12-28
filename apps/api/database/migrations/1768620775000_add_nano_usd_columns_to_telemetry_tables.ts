import { BaseSchema } from '@adonisjs/lucid/schema'
import ModelPricingService from '#services/model_pricing_service'
import {
  parseCacheWriteByTtl,
  toSafeNumber,
} from '#telemetry/drivers/postgres/postgres_query_builder'

const BACKFILL_CHUNK_SIZE = 1000

interface RequestBackfillRow {
  device_id: string
  session_id: string
  turn_id: string
  request_id: string
  model: string
  input_tokens: string | number
  output_tokens: string | number
  cache_read_tokens: string | number
  cache_write_tokens: string | number
  cache_write_by_ttl: unknown
}

/**
 * Adds `cost_nano_usd` and `cache_savings_nano_usd` BIGINT columns (`1 USD = 1_000_000_000`
 * nano-USD) to `telemetry_turns` and `telemetry_requests`, and backfills any pre-existing
 * telemetry rows using `ModelPricingService`.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('telemetry_turns', (table) => {
      table.bigInteger('cost_nano_usd').notNullable().defaultTo(0)
      table.bigInteger('cache_savings_nano_usd').notNullable().defaultTo(0)
    })

    this.schema.alterTable('telemetry_requests', (table) => {
      table.bigInteger('cost_nano_usd').notNullable().defaultTo(0)
      table.bigInteger('cache_savings_nano_usd').notNullable().defaultTo(0)
    })

    this.defer(async (db) => {
      const pricingService = new ModelPricingService()
      let cursor: {
        deviceId: string
        sessionId: string
        turnId: string
        requestId: string
      } | null = null
      let updatedAnyRequest = false

      while (true) {
        const whereClause = cursor
          ? 'WHERE (device_id, session_id, turn_id, request_id) > (?::uuid, ?, ?, ?)'
          : ''
        const bindings = cursor
          ? [
              cursor.deviceId,
              cursor.sessionId,
              cursor.turnId,
              cursor.requestId,
              BACKFILL_CHUNK_SIZE,
            ]
          : [BACKFILL_CHUNK_SIZE]

        const result = await db.rawQuery(
          `
          SELECT
            device_id::text AS device_id,
            session_id,
            turn_id,
            request_id,
            model,
            input_tokens,
            output_tokens,
            cache_read_tokens,
            cache_write_tokens,
            cache_write_by_ttl
          FROM telemetry_requests
          ${whereClause}
          ORDER BY device_id ASC, session_id ASC, turn_id ASC, request_id ASC
          LIMIT ?
          `,
          bindings
        )

        const rows = (result.rows ?? []) as RequestBackfillRow[]
        if (rows.length === 0) {
          break
        }

        const valuePlaceholders: string[] = []
        const updateBindings: Array<string | number> = []

        for (const row of rows) {
          const rawTtl =
            typeof row.cache_write_by_ttl === 'string'
              ? safeParseJson(row.cache_write_by_ttl)
              : row.cache_write_by_ttl
          const estimate = pricingService.estimateUsageCostNano(String(row.model ?? ''), {
            inputTokens: toSafeNumber(row.input_tokens),
            outputTokens: toSafeNumber(row.output_tokens),
            cacheReadTokens: toSafeNumber(row.cache_read_tokens),
            cacheWriteTokens: toSafeNumber(row.cache_write_tokens),
            cacheWriteByTtl: parseCacheWriteByTtl(rawTtl),
          })

          valuePlaceholders.push('(?, ?, ?, ?, ?::bigint, ?::bigint)')
          updateBindings.push(
            String(row.device_id),
            String(row.session_id),
            String(row.turn_id),
            String(row.request_id),
            estimate.costNanoUsd,
            estimate.cacheSavingsNanoUsd
          )
        }

        await db.rawQuery(
          `
          UPDATE telemetry_requests AS r
          SET
            cost_nano_usd = v.cost_nano_usd,
            cache_savings_nano_usd = v.cache_savings_nano_usd
          FROM (
            VALUES ${valuePlaceholders.join(', ')}
          ) AS v(device_id_txt, session_id, turn_id, request_id, cost_nano_usd, cache_savings_nano_usd)
          WHERE r.device_id = v.device_id_txt::uuid
            AND r.session_id = v.session_id
            AND r.turn_id = v.turn_id
            AND r.request_id = v.request_id
          `,
          updateBindings
        )

        updatedAnyRequest = true
        const last = rows[rows.length - 1]!
        cursor = {
          deviceId: String(last.device_id),
          sessionId: String(last.session_id),
          turnId: String(last.turn_id),
          requestId: String(last.request_id),
        }

        if (rows.length < BACKFILL_CHUNK_SIZE) {
          break
        }
      }

      if (updatedAnyRequest) {
        await db.rawQuery(
          `
          UPDATE telemetry_turns AS t
          SET
            cost_nano_usd = agg.cost_nano_usd,
            cache_savings_nano_usd = agg.cache_savings_nano_usd
          FROM (
            SELECT
              device_id,
              session_id,
              turn_id,
              COALESCE(SUM(cost_nano_usd), 0)::bigint AS cost_nano_usd,
              COALESCE(SUM(cache_savings_nano_usd), 0)::bigint AS cache_savings_nano_usd
            FROM telemetry_requests
            GROUP BY device_id, session_id, turn_id
          ) AS agg
          WHERE t.device_id = agg.device_id
            AND t.session_id = agg.session_id
            AND t.turn_id = agg.turn_id
          `
        )
      }
    })
  }

  async down() {
    this.schema.alterTable('telemetry_requests', (table) => {
      table.dropColumn('cache_savings_nano_usd')
      table.dropColumn('cost_nano_usd')
    })

    this.schema.alterTable('telemetry_turns', (table) => {
      table.dropColumn('cache_savings_nano_usd')
      table.dropColumn('cost_nano_usd')
    })
  }
}

function safeParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}
