import { readFile } from 'node:fs/promises'
import type {
  TelemetryRequestInput,
  TelemetryRequestStatus,
  TelemetryStopReason,
  TelemetryTurnIngestInput,
  TelemetryTurnStatus,
} from '@toktaken/shared'
import { normalizeModelIdentifier, toValidIsoTimestamp } from '@toktaken/harness-core'
import type {
  AntigravityStepSqliteEnrichment,
  AntigravityTranscriptStep,
} from './types.js'

export interface ExtractTurnsOptions {
  conversationId: string
  harness: string
  harnessVersion?: string
  projectKey?: string
  /** Optional parent conversation ID when this transcript belongs to a subagent */
  parentConversationId?: string
  /** Optional subagent role/name */
  subagentRole?: string
  /** Only emit turns whose last step_index is strictly greater than this watermark */
  afterStepIndex?: number
  /** Fallback model name from hook stdin when transcript step omits `model` */
  fallbackModel?: string
  /** Optional hook-reported termination reason for the latest turn */
  latestTerminationReason?: string
  /**
   * Optional real-time completion timestamp (e.g. Stop hook `ctx.now`) used ONLY for the latest
   * segment when SQLite enrichment does not provide exact `completedAtIso`. Omit during
   * historical backfill so turns without reliable end timestamps record `durationMs = 0`.
   */
  latestEndedAtIso?: string
  /** Optional per-step high-precision metadata from Antigravity's conversation SQLite DB */
  sqliteEnrichments?: ReadonlyMap<number, AntigravityStepSqliteEnrichment>
}

export interface ExtractedTurnsResult {
  turns: TelemetryTurnIngestInput[]
  highestStepIndex: number
  highestReportedStepIndex: number | null
}

interface RawTurnSegment {
  anchorStepIndex: number
  turnUuid?: string
  steps: AntigravityTranscriptStep[]
  plannerSteps: AntigravityTranscriptStep[]
  errorSteps: AntigravityTranscriptStep[]
}

export async function parseTranscriptFile(
  transcriptPath: string
): Promise<AntigravityTranscriptStep[]> {
  const raw = await readFile(transcriptPath, 'utf8')
  return parseTranscriptContent(raw)
}

export function parseTranscriptContent(raw: string): AntigravityTranscriptStep[] {
  const steps: AntigravityTranscriptStep[] = []
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const parsed = JSON.parse(trimmed) as Partial<AntigravityTranscriptStep>
      if (typeof parsed.step_index === 'number' && typeof parsed.type === 'string') {
        steps.push(parsed as AntigravityTranscriptStep)
      }
    } catch {
      // Skip partially flushed or malformed lines gracefully.
    }
  }
  steps.sort((a, b) => a.step_index - b.step_index)
  return steps
}

/**
 * Groups Antigravity transcript steps into logical user/agent turns and maps each
 * `PLANNER_RESPONSE` step into a canonical TokTaken `TelemetryRequestInput`.
 */
export function extractTurnsFromSteps(
  steps: readonly AntigravityTranscriptStep[],
  options: ExtractTurnsOptions
): ExtractedTurnsResult {
  if (steps.length === 0) {
    return { turns: [], highestStepIndex: -1, highestReportedStepIndex: null }
  }

  const highestStepIndex = steps[steps.length - 1]?.step_index ?? -1
  const segments = segmentStepsIntoTurns(steps, options.sqliteEnrichments)
  const turns: TelemetryTurnIngestInput[] = []
  let highestReportedStepIndex: number | null = null

  const lastSegmentIndex = segments.length - 1

  for (const [segmentIdx, segment] of segments.entries()) {
    if (segment.plannerSteps.length === 0) {
      continue
    }

    const newPlannerSteps =
      options.afterStepIndex !== undefined
        ? segment.plannerSteps.filter((step) => step.step_index > options.afterStepIndex!)
        : segment.plannerSteps

    if (newPlannerSteps.length === 0) {
      continue
    }

    const isContinuation = newPlannerSteps.length < segment.plannerSteps.length
    const effectiveSegment: RawTurnSegment = isContinuation
      ? { ...segment, plannerSteps: newPlannerSteps }
      : segment

    const lastPlannerStep = newPlannerSteps[newPlannerSteps.length - 1]
    const segmentWatermarkStep = lastPlannerStep?.step_index ?? -1

    const isLatestSegment = segmentIdx === lastSegmentIndex
    const latestEndedAtIso = isLatestSegment ? options.latestEndedAtIso : undefined
    const requests = buildRequestsForSegment(effectiveSegment, options, latestEndedAtIso)
    if (requests.length === 0) {
      continue
    }

    const baseTurnId = `${options.conversationId}:t:${segment.anchorStepIndex}`
    const turnId = isContinuation
      ? `${baseTurnId}:c:${newPlannerSteps[0]!.step_index}`
      : baseTurnId
    const parentTurnId = isContinuation ? baseTurnId : options.parentConversationId

    const turnTiming = computeTurnTiming(
      effectiveSegment,
      requests,
      options.sqliteEnrichments,
      latestEndedAtIso
    )
    const turnStatus = resolveTurnStatus(
      effectiveSegment,
      isLatestSegment ? options.latestTerminationReason : undefined
    )

    const tags: Record<string, string> = {}
    if (isLatestSegment && options.latestTerminationReason) {
      tags.terminationReason = options.latestTerminationReason
    }
    if (options.parentConversationId) {
      tags.parentConversationId = options.parentConversationId
    }

    const turn: TelemetryTurnIngestInput = {
      sessionId: options.conversationId,
      turnId,
      harness: options.harness,
      status: turnStatus,
      endedAt: turnTiming.endedAt,
      durationMs: turnTiming.durationMs,
      requests,
      ...(parentTurnId ? { parentTurnId } : {}),
      ...(options.harnessVersion ? { harnessVersion: options.harnessVersion } : {}),
      ...(options.projectKey ? { projectKey: options.projectKey } : {}),
      ...(turnTiming.startedAt ? { startedAt: turnTiming.startedAt } : {}),
      ...(Object.keys(tags).length > 0 ? { tags } : {}),
    }

    turns.push(turn)
    highestReportedStepIndex = Math.max(highestReportedStepIndex ?? -1, segmentWatermarkStep)
  }

  return {
    turns,
    highestStepIndex,
    highestReportedStepIndex,
  }
}

function segmentStepsIntoTurns(
  steps: readonly AntigravityTranscriptStep[],
  sqliteEnrichments?: ReadonlyMap<number, AntigravityStepSqliteEnrichment>
): RawTurnSegment[] {
  const segments: RawTurnSegment[] = []
  let current: RawTurnSegment | null = null

  for (const step of steps) {
    const enrichment = sqliteEnrichments?.get(step.step_index)
    const isUserTurnStart = step.type === 'USER_INPUT'

    if (!current || isUserTurnStart) {
      current = {
        anchorStepIndex: step.step_index,
        ...(enrichment?.turnUuid ? { turnUuid: enrichment.turnUuid } : {}),
        steps: [],
        plannerSteps: [],
        errorSteps: [],
      }
      segments.push(current)
    }

    if (!current.turnUuid && enrichment?.turnUuid) {
      current.turnUuid = enrichment.turnUuid
    }

    current.steps.push(step)
    if (step.type === 'PLANNER_RESPONSE' && hasTokenAccounting(step, enrichment)) {
      current.plannerSteps.push(step)
    } else if (step.type === 'ERROR_MESSAGE') {
      current.errorSteps.push(step)
    }
  }

  return segments
}

function hasTokenAccounting(
  step: AntigravityTranscriptStep,
  enrichment?: AntigravityStepSqliteEnrichment
): boolean {
  return (
    typeof step.input_tokens === 'number' ||
    typeof step.output_tokens === 'number' ||
    typeof enrichment?.inputTokens === 'number' ||
    typeof enrichment?.outputTokens === 'number'
  )
}

/** Maximum step/hook fallback gap (30 min) accepted when SQLite `completed_at` is unavailable. */
const MAX_FALLBACK_DURATION_MS = 30 * 60 * 1000

function buildRequestsForSegment(
  segment: RawTurnSegment,
  options: ExtractTurnsOptions,
  latestEndedAtIso?: string
): TelemetryRequestInput[] {
  // Index steps strictly within the current turn segment so we NEVER cross turn boundaries
  // into the next USER_INPUT step when estimating request duration.
  const segmentStepPosition = new Map<number, number>()
  for (const [pos, step] of segment.steps.entries()) {
    segmentStepPosition.set(step.step_index, pos)
  }

  const requestType = options.parentConversationId ? 'subagent' : 'main'
  const requests: TelemetryRequestInput[] = []
  const lastPlannerStepIndex = segment.plannerSteps[segment.plannerSteps.length - 1]?.step_index

  for (const [sequence, step] of segment.plannerSteps.entries()) {
    const rawEnrichment = options.sqliteEnrichments?.get(step.step_index)
    const enrichment = isEnrichmentConsistentWithStep(step, rawEnrichment)
      ? rawEnrichment
      : undefined
    const rawModel = step.model?.trim() || options.fallbackModel?.trim() || 'unknown'
    const normalizedModel = normalizeModelIdentifier(rawModel)

    const inputTokens = step.input_tokens ?? enrichment?.inputTokens ?? 0
    const outputTokens = step.output_tokens ?? enrichment?.outputTokens ?? 0
    const cacheReadTokens = step.cache_read_tokens ?? enrichment?.cacheReadTokens ?? 0
    const cacheWriteTokens = step.cache_write_tokens ?? enrichment?.cacheWriteTokens
    const reasoningTokens = step.reasoning_tokens ?? enrichment?.reasoningTokens

    const startedAt =
      enrichment?.startedAtIso ?? toValidIsoTimestamp(step.created_at) ?? undefined

    let durationMs = enrichment?.durationMs
    if (durationMs === undefined && startedAt) {
      const startMs = Date.parse(startedAt)
      const pos = segmentStepPosition.get(step.step_index)
      const nextStepInTurn = pos !== undefined ? segment.steps[pos + 1] : undefined
      if (nextStepInTurn) {
        const nextCreated = nextStepInTurn.created_at
          ? Date.parse(nextStepInTurn.created_at)
          : Number.NaN
        if (
          !Number.isNaN(startMs) &&
          !Number.isNaN(nextCreated) &&
          nextCreated >= startMs &&
          nextCreated - startMs <= MAX_FALLBACK_DURATION_MS
        ) {
          durationMs = nextCreated - startMs
        }
      } else if (step.step_index === lastPlannerStepIndex && latestEndedAtIso) {
        const hookEndMs = Date.parse(latestEndedAtIso)
        if (
          !Number.isNaN(startMs) &&
          !Number.isNaN(hookEndMs) &&
          hookEndMs >= startMs &&
          hookEndMs - startMs <= MAX_FALLBACK_DURATION_MS
        ) {
          durationMs = hookEndMs - startMs
        }
      }
    }

    const status = mapStepStatus(step.status)
    const stopReason = mapStopReason(step, status)
    const requestId = `${options.conversationId}:step:${step.step_index}`

    const reqTags: Record<string, string> = {}
    if (enrichment?.upstreamRequestId) {
      reqTags.upstreamRequestId = enrichment.upstreamRequestId
    }
    if (step.tool_calls && step.tool_calls.length > 0) {
      reqTags.toolCallCount = String(step.tool_calls.length)
    }

    const request: TelemetryRequestInput = {
      requestId,
      sequence,
      model: normalizedModel.model,
      type: requestType,
      status,
      stopReason,
      streaming: true,
      durationMs: Math.max(0, Math.round(durationMs ?? 0)),
      usage: {
        inputTokens,
        outputTokens,
        cacheReadTokens,
        ...(cacheWriteTokens !== undefined ? { cacheWriteTokens } : {}),
        ...(reasoningTokens !== undefined ? { reasoningTokens } : {}),
      },
      ...(normalizedModel.provider ? { provider: normalizedModel.provider } : {}),
      ...(normalizedModel.reasoningEffort
        ? { reasoningEffort: normalizedModel.reasoningEffort }
        : {}),
      ...(options.subagentRole ? { subagentRole: options.subagentRole } : {}),
      ...(startedAt ? { startedAt } : {}),
      ...(enrichment?.ttftMs !== undefined ? { ttftMs: enrichment.ttftMs } : {}),
      ...(Object.keys(reqTags).length > 0 ? { tags: reqTags } : {}),
    }

    requests.push(request)
  }

  return requests
}

function computeTurnTiming(
  segment: RawTurnSegment,
  requests: readonly TelemetryRequestInput[],
  sqliteEnrichments?: ReadonlyMap<number, AntigravityStepSqliteEnrichment>,
  latestEndedAtIso?: string
): { startedAt?: string; endedAt: string; durationMs: number } {
  let minStartMs = Number.POSITIVE_INFINITY
  let maxEndMs = Number.NEGATIVE_INFINITY

  for (const step of segment.steps) {
    const rawEnrichment = sqliteEnrichments?.get(step.step_index)
    const enrichment = isEnrichmentConsistentWithStep(step, rawEnrichment)
      ? rawEnrichment
      : undefined
    const startIso = enrichment?.startedAtIso ?? toValidIsoTimestamp(step.created_at)
    const endIso = enrichment?.completedAtIso ?? startIso

    if (startIso) {
      const ms = Date.parse(startIso)
      if (!Number.isNaN(ms) && ms < minStartMs) minStartMs = ms
    }
    if (endIso) {
      const ms = Date.parse(endIso)
      if (!Number.isNaN(ms) && ms > maxEndMs) maxEndMs = ms
    }
  }

  for (const req of requests) {
    if (!req.startedAt) continue
    const startMs = Date.parse(req.startedAt)
    if (Number.isNaN(startMs)) continue
    if (startMs < minStartMs) minStartMs = startMs
    const endMs = startMs + req.durationMs
    if (endMs > maxEndMs) maxEndMs = endMs
  }

  const lastStep = segment.steps[segment.steps.length - 1]
  const lastStepRawEnrichment = lastStep ? sqliteEnrichments?.get(lastStep.step_index) : undefined
  const lastStepEnrichment =
    lastStep && isEnrichmentConsistentWithStep(lastStep, lastStepRawEnrichment)
      ? lastStepRawEnrichment
      : undefined

  let hasReliableEnd = Boolean(lastStepEnrichment?.completedAtIso)

  // Real-time Stop hook fallback: when SQLite did not provide `completedAtIso` for the final
  // step, accept `latestEndedAtIso` (`ctx.now`) only if it is within a sane window of the last
  // observed step timestamp so stale/replayed hooks cannot stretch historical turns.
  if (!hasReliableEnd && latestEndedAtIso && Number.isFinite(maxEndMs)) {
    const hookEndMs = Date.parse(latestEndedAtIso)
    if (
      !Number.isNaN(hookEndMs) &&
      hookEndMs >= maxEndMs &&
      hookEndMs - maxEndMs <= MAX_FALLBACK_DURATION_MS
    ) {
      maxEndMs = hookEndMs
      hasReliableEnd = true
    }
  }

  const nowIso = new Date().toISOString()
  const startedAt = Number.isFinite(minStartMs) ? new Date(minStartMs).toISOString() : undefined
  const endedAt = Number.isFinite(maxEndMs)
    ? new Date(maxEndMs).toISOString()
    : startedAt ?? nowIso

  // For historical backfill turns without a reliable completion timestamp (no SQLite `completed_at`
  // and no real-time Stop hook timestamp), record durationMs = 0 so unreliable durations are
  // excluded from Agent runtime totals and averages while preserving exact token/cost accounting.
  let durationMs = 0
  if (hasReliableEnd && startedAt) {
    const delta = Date.parse(endedAt) - Date.parse(startedAt)
    if (Number.isFinite(delta) && delta > 0) {
      durationMs = Math.round(delta)
    }
  }
  if (hasReliableEnd && durationMs === 0) {
    durationMs = requests.reduce((sum, req) => sum + req.durationMs, 0)
  }

  return {
    ...(startedAt ? { startedAt } : {}),
    endedAt,
    durationMs,
  }
}

function isEnrichmentConsistentWithStep(
  step: AntigravityTranscriptStep,
  enrichment?: AntigravityStepSqliteEnrichment
): enrichment is AntigravityStepSqliteEnrichment {
  if (!enrichment) return false
  if (
    typeof step.input_tokens === 'number' &&
    typeof enrichment.inputTokens === 'number' &&
    step.input_tokens !== enrichment.inputTokens
  ) {
    return false
  }
  if (
    typeof step.output_tokens === 'number' &&
    typeof enrichment.outputTokens === 'number' &&
    step.output_tokens !== enrichment.outputTokens
  ) {
    return false
  }
  return true
}

function mapStepStatus(rawStatus: string | undefined): TelemetryRequestStatus {
  const upper = rawStatus?.toUpperCase()
  if (!upper || upper === 'DONE') return 'ok'
  if (upper === 'CANCELED' || upper === 'CANCELLED') return 'cancelled'
  if (upper === 'ERROR') return 'error'
  return 'ok'
}

function mapStopReason(
  step: AntigravityTranscriptStep,
  status: TelemetryRequestStatus
): TelemetryStopReason {
  if (status === 'error') return 'error'
  if (step.tool_calls && step.tool_calls.length > 0) return 'tool_use'
  return 'end_turn'
}

function resolveTurnStatus(
  segment: RawTurnSegment,
  terminationReason?: string
): TelemetryTurnStatus {
  const reason = terminationReason?.toUpperCase()
  if (reason === 'USER_CANCELED') return 'cancelled'
  if (reason === 'ERROR') return 'error'
  if (
    reason === 'MAX_INVOCATIONS' ||
    reason === 'MAX_FORCED_INVOCATIONS' ||
    reason === 'MAX_TOKEN_BUDGET_EXCEEDED'
  ) {
    return 'max_steps'
  }

  const lastStep = segment.steps[segment.steps.length - 1]
  if (lastStep?.status?.toUpperCase() === 'CANCELED') {
    return 'cancelled'
  }
  if (segment.errorSteps.length > 0 && lastStep?.type === 'ERROR_MESSAGE') {
    return 'error'
  }
  return 'completed'
}
