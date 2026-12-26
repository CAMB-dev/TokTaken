import { existsSync } from 'node:fs'
import type {
  AntigravityConversationMetadata,
  AntigravityStepSqliteEnrichment,
} from './types.js'

interface ProtoField {
  fieldNumber: number
  wireType: number
  varint?: bigint
  bytes?: Uint8Array
}

interface SqliteStatementLike {
  all(...params: unknown[]): unknown[]
  get(...params: unknown[]): unknown
}

interface SqliteDatabaseLike {
  prepare(sql: string): SqliteStatementLike
  close(): void
}

interface NodeSqliteModuleLike {
  DatabaseSync: new (
    location: string,
    options?: { readOnly?: boolean; timeout?: number }
  ) => SqliteDatabaseLike
}

let cachedSqliteModule: Promise<NodeSqliteModuleLike | null> | null = null

async function loadNodeSqlite(): Promise<NodeSqliteModuleLike | null> {
  if (!cachedSqliteModule) {
    cachedSqliteModule = import('node:sqlite')
      .then((mod) => mod as unknown as NodeSqliteModuleLike)
      .catch(() => null)
  }
  return cachedSqliteModule
}

/**
 * Best-effort, read-only extraction of exact per-step timing (`ttftMs`, `durationMs`),
 * thinking/reasoning token count, and turn UUIDs from Antigravity's local SQLite conversation DB.
 *
 * Completely optional: if `node:sqlite` is unavailable, locked, or the protobuf layout changes,
 * callers transparently fall back to `transcript.jsonl` timestamps and counts.
 */
export async function readConversationStepEnrichments(
  dbPath: string
): Promise<Map<number, AntigravityStepSqliteEnrichment>> {
  const result = new Map<number, AntigravityStepSqliteEnrichment>()
  if (!existsSync(dbPath)) {
    return result
  }

  const sqlite = await loadNodeSqlite()
  if (!sqlite) {
    return result
  }

  let db: SqliteDatabaseLike | null = null
  try {
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true, timeout: 500 })
    const rows = db
      .prepare('SELECT idx, metadata FROM steps WHERE metadata IS NOT NULL ORDER BY idx ASC')
      .all() as Array<{ idx: number; metadata: Uint8Array | null }>

    for (const row of rows) {
      if (typeof row.idx !== 'number' || !row.metadata || row.metadata.byteLength === 0) {
        continue
      }
      const parsed = decodeStepMetadataBlob(row.idx, row.metadata)
      if (parsed) {
        result.set(row.idx, parsed)
      }
    }
  } catch {
    // Fail open if SQLite is locked or schema differs across agy versions.
  } finally {
    try {
      db?.close()
    } catch {
      // Ignore close error.
    }
  }

  return result
}

/**
 * Best-effort read of workspace URIs and parent/subagent linkage from `conversation_summaries.db`.
 */
export async function readConversationSummariesMetadata(
  summariesDbPath: string
): Promise<Map<string, AntigravityConversationMetadata>> {
  const result = new Map<string, AntigravityConversationMetadata>()
  if (!existsSync(summariesDbPath)) {
    return result
  }

  const sqlite = await loadNodeSqlite()
  if (!sqlite) {
    return result
  }

  let db: SqliteDatabaseLike | null = null
  try {
    db = new sqlite.DatabaseSync(summariesDbPath, { readOnly: true, timeout: 500 })
    const rows = db
      .prepare(
        `SELECT conversation_id, workspace_uris, source, agent_name, parent_conversation_id, spawner_conversation_id
         FROM conversation_summaries`
      )
      .all() as Array<{
      conversation_id: string
      workspace_uris?: string
      source?: string
      agent_name?: string
      parent_conversation_id?: string
      spawner_conversation_id?: string
    }>

    for (const row of rows) {
      if (!row.conversation_id) continue
      const workspacePaths = parseWorkspaceUrisJson(row.workspace_uris)
      const parentConversationId =
        row.parent_conversation_id?.trim() || row.spawner_conversation_id?.trim() || undefined
      const agentName = row.agent_name?.trim() || undefined
      const source = row.source?.trim() || undefined
      result.set(row.conversation_id, {
        workspacePaths,
        ...(parentConversationId ? { parentConversationId } : {}),
        ...(agentName ? { agentName } : {}),
        ...(source ? { source } : {}),
      })
    }
  } catch {
    // Fail open if summaries DB is missing columns or locked.
  } finally {
    try {
      db?.close()
    } catch {
      // Ignore close error.
    }
  }

  return result
}

function parseWorkspaceUrisJson(raw: string | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)
  } catch {
    return []
  }
}

/**
 * Decodes Antigravity `StepMetadata` protobuf fields observed on `PLANNER_RESPONSE` steps:
 * - field 1: created_at (google.protobuf.Timestamp {1: seconds, 2: nanos})
 * - field 6: first_token_at / stream_started_at (google.protobuf.Timestamp)
 * - field 7: completed_at (google.protobuf.Timestamp)
 * - field 9: ModelUsage message:
 *     - field 2: input_tokens (uncached)
 *     - field 3: output_tokens (total output including reasoning)
 *     - field 4: cache_write_tokens (when present)
 *     - field 5: cache_read_tokens
 *     - field 7: upstream response/request id
 *     - field 9: reasoning_tokens (thinking)
 *     - field 10: text_output_tokens (non-thinking; sanity check: field9 + field10 === field3)
 * - field 12: turn_uuid (shared across steps in the same turn)
 */
export function decodeStepMetadataBlob(
  stepIndex: number,
  blob: Uint8Array
): AntigravityStepSqliteEnrichment | null {
  try {
    const fields = decodeProtoFields(blob)
    let createdMs: number | undefined
    let firstTokenMs: number | undefined
    let completedMs: number | undefined
    let turnUuid: string | undefined
    let usageFields: ProtoField[] | undefined

    for (const field of fields) {
      if (field.wireType !== 2 || !field.bytes) continue
      if (field.fieldNumber === 1) {
        createdMs = decodeTimestampMs(field.bytes)
      } else if (field.fieldNumber === 6) {
        firstTokenMs = decodeTimestampMs(field.bytes)
      } else if (field.fieldNumber === 7) {
        completedMs = decodeTimestampMs(field.bytes)
      } else if (field.fieldNumber === 9) {
        usageFields = decodeProtoFields(field.bytes)
      } else if (field.fieldNumber === 12) {
        const candidate = decodeUtf8IfPrintable(field.bytes)
        if (candidate) turnUuid = candidate
      }
    }

    let inputTokens: number | undefined
    let outputTokens: number | undefined
    let cacheWriteTokens: number | undefined
    let cacheReadTokens: number | undefined
    let reasoningTokens: number | undefined
    let textOutputTokens: number | undefined
    let upstreamRequestId: string | undefined

    if (usageFields) {
      for (const field of usageFields) {
        if (field.wireType === 0 && field.varint !== undefined) {
          const num = safeVarintToNumber(field.varint)
          if (num === undefined) continue
          if (field.fieldNumber === 2) inputTokens = num
          else if (field.fieldNumber === 3) outputTokens = num
          else if (field.fieldNumber === 4) cacheWriteTokens = num
          else if (field.fieldNumber === 5) cacheReadTokens = num
          else if (field.fieldNumber === 9) reasoningTokens = num
          else if (field.fieldNumber === 10) textOutputTokens = num
        } else if (field.wireType === 2 && field.bytes && field.fieldNumber === 7) {
          upstreamRequestId = decodeUtf8IfPrintable(field.bytes)
        }
      }
    }

    // Verify field 9 + field 10 consistency with output_tokens before trusting reasoningTokens.
    const verifiedReasoningTokens =
      reasoningTokens !== undefined &&
      outputTokens !== undefined &&
      (textOutputTokens === undefined || reasoningTokens + textOutputTokens === outputTokens) &&
      reasoningTokens <= outputTokens
        ? reasoningTokens
        : undefined

    const durationMs =
      createdMs !== undefined && completedMs !== undefined && completedMs >= createdMs
        ? Math.round(completedMs - createdMs)
        : undefined

    const ttftMs =
      createdMs !== undefined &&
      firstTokenMs !== undefined &&
      firstTokenMs >= createdMs &&
      (completedMs === undefined || firstTokenMs <= completedMs)
        ? Math.round(firstTokenMs - createdMs)
        : undefined

    if (
      createdMs === undefined &&
      completedMs === undefined &&
      inputTokens === undefined &&
      outputTokens === undefined &&
      turnUuid === undefined
    ) {
      return null
    }

    return {
      stepIndex,
      ...(createdMs !== undefined ? { startedAtIso: new Date(createdMs).toISOString() } : {}),
      ...(completedMs !== undefined ? { completedAtIso: new Date(completedMs).toISOString() } : {}),
      ...(ttftMs !== undefined ? { ttftMs } : {}),
      ...(durationMs !== undefined ? { durationMs } : {}),
      ...(inputTokens !== undefined ? { inputTokens } : {}),
      ...(outputTokens !== undefined ? { outputTokens } : {}),
      ...(cacheReadTokens !== undefined ? { cacheReadTokens } : {}),
      ...(cacheWriteTokens !== undefined ? { cacheWriteTokens } : {}),
      ...(verifiedReasoningTokens !== undefined ? { reasoningTokens: verifiedReasoningTokens } : {}),
      ...(upstreamRequestId ? { upstreamRequestId } : {}),
      ...(turnUuid ? { turnUuid } : {}),
    }
  } catch {
    return null
  }
}

function decodeProtoFields(buf: Uint8Array): ProtoField[] {
  const fields: ProtoField[] = []
  let offset = 0
  while (offset < buf.length) {
    const tagRead = readVarint(buf, offset)
    if (!tagRead) break
    const tag = Number(tagRead.value)
    offset = tagRead.nextOffset
    const fieldNumber = tag >>> 3
    const wireType = tag & 0x07
    if (fieldNumber <= 0) break

    if (wireType === 0) {
      const valRead = readVarint(buf, offset)
      if (!valRead) break
      offset = valRead.nextOffset
      fields.push({ fieldNumber, wireType, varint: valRead.value })
    } else if (wireType === 1) {
      if (offset + 8 > buf.length) break
      fields.push({ fieldNumber, wireType, bytes: buf.subarray(offset, offset + 8) })
      offset += 8
    } else if (wireType === 2) {
      const lenRead = readVarint(buf, offset)
      if (!lenRead) break
      const length = Number(lenRead.value)
      offset = lenRead.nextOffset
      if (length < 0 || offset + length > buf.length) break
      fields.push({ fieldNumber, wireType, bytes: buf.subarray(offset, offset + length) })
      offset += length
    } else if (wireType === 5) {
      if (offset + 4 > buf.length) break
      fields.push({ fieldNumber, wireType, bytes: buf.subarray(offset, offset + 4) })
      offset += 4
    } else {
      break
    }
  }
  return fields
}

function readVarint(buf: Uint8Array, start: number): { value: bigint; nextOffset: number } | null {
  let result = 0n
  let shift = 0n
  let offset = start
  while (offset < buf.length && shift <= 63n) {
    const byte = buf[offset]
    if (byte === undefined) return null
    offset += 1
    result |= BigInt(byte & 0x7f) << shift
    if ((byte & 0x80) === 0) {
      return { value: result, nextOffset: offset }
    }
    shift += 7n
  }
  return null
}

function decodeTimestampMs(buf: Uint8Array): number | undefined {
  const fields = decodeProtoFields(buf)
  let seconds: number | undefined
  let nanos = 0
  for (const field of fields) {
    if (field.wireType !== 0 || field.varint === undefined) continue
    if (field.fieldNumber === 1) {
      seconds = safeVarintToNumber(field.varint)
    } else if (field.fieldNumber === 2) {
      nanos = safeVarintToNumber(field.varint) ?? 0
    }
  }
  if (seconds === undefined || seconds < 1_500_000_000 || seconds > 4_000_000_000) {
    return undefined
  }
  return seconds * 1000 + Math.floor(nanos / 1_000_000)
}

function safeVarintToNumber(val: bigint): number | undefined {
  if (val < 0n || val > BigInt(Number.MAX_SAFE_INTEGER)) return undefined
  return Number(val)
}

function decodeUtf8IfPrintable(buf: Uint8Array): string | undefined {
  if (buf.length === 0 || buf.length > 128) return undefined
  const text = Buffer.from(buf).toString('utf8')
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    if (code < 0x20 || code >= 0x7f) return undefined
  }
  return text
}
