import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import {
  createReporterLogger,
  DiskSpoolStore,
  FileCursorStore,
  loadReporterConfig,
  normalizeModelIdentifier,
  resolveReporterPaths,
  sanitizeTurnPayload,
  TelemetryReporter,
  TokTakenIngestClient,
  updateStoredConfig,
} from '../src/index.js'

function sampleTurn(overrides: Partial<TelemetryTurnIngestInput> = {}): TelemetryTurnIngestInput {
  return {
    sessionId: 'sess-001',
    turnId: 'sess-001:t:0',
    harness: 'antigravity-cli',
    harnessVersion: '1.6.4',
    projectKey: 'TokTaken',
    status: 'completed',
    startedAt: '2026-12-25T04:19:12.000Z',
    endedAt: '2026-12-25T04:19:20.000Z',
    durationMs: 8000,
    requests: [
      {
        requestId: 'sess-001:step:1',
        sequence: 0,
        model: 'gemini-4-neon',
        provider: 'google',
        type: 'main',
        reasoningEffort: 'high',
        status: 'ok',
        stopReason: 'end_turn',
        streaming: true,
        startedAt: '2026-12-25T04:19:12.000Z',
        ttftMs: 1200,
        durationMs: 8000,
        usage: {
          inputTokens: 11687,
          outputTokens: 414,
          cacheReadTokens: 0,
          reasoningTokens: 231,
        },
      },
    ],
    ...overrides,
  }
}

describe('normalizeModelIdentifier', () => {
  it('splits trailing effort suffixes and infers Google provider', () => {
    assert.deepEqual(normalizeModelIdentifier('gemini-4-neon-high'), {
      model: 'gemini-4-neon',
      provider: 'google',
      reasoningEffort: 'high',
    })
    assert.deepEqual(normalizeModelIdentifier('gemini-4-neon-xhigh'), {
      model: 'gemini-4-neon',
      provider: 'google',
      reasoningEffort: 'xhigh',
    })
  })

  it('handles display parenthesized effort and provider prefixes', () => {
    assert.deepEqual(normalizeModelIdentifier('anthropic/claude-opus-4-6 (max)'), {
      model: 'claude-opus-4-6',
      provider: 'anthropic',
      reasoningEffort: 'max',
    })
  })
})

describe('sanitizeTurnPayload', () => {
  it('clamps reasoningTokens to outputTokens and deduplicates requestIds', () => {
    const dirty = sampleTurn({
      durationMs: -50,
      requests: [
        {
          requestId: 'dup-req',
          model: 'gemini-4-neon',
          type: 'main',
          durationMs: 123.7,
          usage: {
            inputTokens: 100.4,
            outputTokens: 50,
            reasoningTokens: 80,
            cacheWriteTiers: [
              { ttlSeconds: 300, tokens: 40 },
              { ttlSeconds: 300, tokens: 10 },
            ],
          },
        },
        {
          requestId: 'dup-req',
          model: 'gemini-4-neon',
          type: 'main',
          durationMs: 200,
          usage: { inputTokens: 10, outputTokens: 20 },
        },
      ],
    })

    const clean = sanitizeTurnPayload(dirty)
    assert.equal(clean.durationMs, 0)
    assert.equal(clean.requests.length, 2)
    assert.equal(clean.requests[0]?.usage.reasoningTokens, 50)
    assert.equal(clean.requests[0]?.usage.inputTokens, 100)
    assert.equal(clean.requests[0]?.durationMs, 124)
    assert.deepEqual(clean.requests[0]?.usage.cacheWriteTiers, [{ ttlSeconds: 300, tokens: 50 }])
    assert.notEqual(clean.requests[0]?.requestId, clean.requests[1]?.requestId)
  })
})

describe('DiskSpoolStore, FileCursorStore, config, and TelemetryReporter', () => {
  it('persists config with env precedence and flushes/retries spool cleanly', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-core-test-'))
    try {
      const paths = resolveReporterPaths({
        env: {
          TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
          TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
        },
      })

      await updateStoredConfig(
        { apiUrl: 'http://127.0.0.1:3333/', deviceKey: 'tt_dev_file_key_123456' },
        paths
      )
      const fromFile = await loadReporterConfig({ paths, env: {} })
      assert.equal(fromFile.apiUrl, 'http://127.0.0.1:3333')
      assert.equal(fromFile.deviceKey, 'tt_dev_file_key_123456')
      assert.equal(fromFile.sources.deviceKey, 'file')

      const fromEnv = await loadReporterConfig({
        paths,
        env: { TOKTAKEN_DEVICE_KEY: 'tt_dev_env_override_999' },
      })
      assert.equal(fromEnv.deviceKey, 'tt_dev_env_override_999')
      assert.equal(fromEnv.sources.deviceKey, 'env')

      const cursorStore = new FileCursorStore(paths.cursorDir)
      await cursorStore.setSessions('antigravity-cli', [
        { sessionId: 's1', lastStepIndex: 5, updatedAt: new Date().toISOString() },
      ])
      await cursorStore.setSessions('antigravity-cli', [
        { sessionId: 's1', lastStepIndex: 2, updatedAt: new Date().toISOString() },
      ])
      const cursor = await cursorStore.getSession('antigravity-cli', 's1')
      assert.equal(cursor?.lastStepIndex, 5)

      const spool = new DiskSpoolStore({
        spoolDir: paths.spoolDir,
        deadLetterDir: paths.deadLetterDir,
      })

      const turn1 = sampleTurn({ turnId: 'sess-001:t:0' })
      const turn2 = sampleTurn({ turnId: 'sess-001:t:8' })
      await spool.enqueue(turn1)
      await spool.enqueue(turn1) // deduped
      await spool.enqueue(turn2)
      assert.equal(await spool.count(), 2)

      let callCount = 0
      const mockFetch: typeof fetch = async (_url, init) => {
        callCount += 1
        const body = JSON.parse(String(init?.body)) as TelemetryTurnIngestInput
        if (callCount === 1) {
          return new Response(
            JSON.stringify({
              data: {
                turnId: body.turnId,
                sessionId: body.sessionId,
                deviceId: 'dev_1',
                acceptedRequests: body.requests.length,
                duplicate: false,
                driver: 'postgres',
              },
            }),
            { status: 201 }
          )
        }
        return new Response(
          JSON.stringify({
            error: { code: 'E_INVALID_TELEMETRY_PAYLOAD', message: 'bad payload' },
          }),
          { status: 422 }
        )
      }

      const client = new TokTakenIngestClient({
        apiUrl: fromFile.apiUrl,
        deviceKey: fromFile.deviceKey,
        fetchImpl: mockFetch,
      })

      const reporter = new TelemetryReporter({
        config: fromFile,
        spool,
        client,
        logger: createReporterLogger({ logFile: paths.logFile }),
      })

      const summary = await reporter.flush()
      assert.equal(summary.sent, 1)
      assert.equal(summary.dropped, 1)
      assert.equal(summary.remaining, 0)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('keeps spooled turns intact on 401 auth failure so fixing the key recovers them', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-auth-test-'))
    try {
      const paths = resolveReporterPaths({
        env: {
          TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
          TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
        },
      })
      const spool = new DiskSpoolStore({
        spoolDir: paths.spoolDir,
        deadLetterDir: paths.deadLetterDir,
      })
      const config = await loadReporterConfig({ paths, env: {} })
      const reporter = new TelemetryReporter({
        config,
        spool,
        logger: createReporterLogger({ logFile: paths.logFile }),
      })

      await reporter.enqueueTurns([sampleTurn()])
      const summary = await reporter.flush()
      assert.equal(summary.deferred, 1)
      assert.equal(summary.dropped, 0)
      assert.equal(summary.remaining, 1)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })
})
