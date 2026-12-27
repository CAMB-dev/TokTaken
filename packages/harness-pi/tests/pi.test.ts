import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { FileCursorStore, type ReporterLogger, type ResolvedReporterConfig } from '@toktaken/harness-core'
import {
  createPiAdapter,
  extractTurnsFromPiSession,
  mapPiUsage,
  normalizePiModelAndProvider,
  parsePiSessionContent,
  PI_EXTENSION_MARKER,
} from '../src/index.js'

const noopLogger: ReporterLogger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
}

const dummyConfig: ResolvedReporterConfig = {
  apiUrl: 'http://127.0.0.1:3333',
  deviceKey: 'tt_dev_test',
  upstreams: [
    {
      name: 'default',
      apiUrl: 'http://127.0.0.1:3333',
      deviceKey: 'tt_dev_test',
      enabled: true,
      timeoutMs: 3000,
      source: 'default',
      primary: true,
    },
  ],
  disabled: false,
  debug: false,
  timeoutMs: 3000,
  harnessOptions: {},
  sources: { apiUrl: 'default', deviceKey: 'file', upstreams: 'default' },
}

describe('@toktaken/harness-pi', () => {
  it('maps Pi usage preserving exclusive input, reasoning subset, and cache write tiers', () => {
    const mapped = mapPiUsage({
      input: 9267,
      output: 168,
      cacheRead: 1024,
      cacheWrite: 1500,
      cacheWrite1h: 500,
      reasoning: 76,
      totalTokens: 11959,
    })
    assert.deepEqual(mapped, {
      inputTokens: 9267,
      outputTokens: 168,
      cacheReadTokens: 1024,
      cacheWriteTokens: 1500,
      cacheWriteTiers: [
        { ttlSeconds: 300, tokens: 1000 },
        { ttlSeconds: 3600, tokens: 500 },
      ],
      reasoningTokens: 76,
    })
  })

  it('normalizes Pi provider aliases and routing suffixes', () => {
    const deepseek = normalizePiModelAndProvider(
      'deepseek-v4.1-flash::only=DeepSeek,nofallback',
      'deepseek',
      'off'
    )
    assert.equal(deepseek.model, 'deepseek-v4.1-flash')
    assert.equal(deepseek.provider, 'deepseek')
    assert.equal(deepseek.reasoningEffort, 'none')
    assert.equal(deepseek.modelRoute, 'only=DeepSeek,nofallback')

    const kimi = normalizePiModelAndProvider('k3', 'kimi-coding', 'xhigh')
    assert.equal(kimi.model, 'k3')
    assert.equal(kimi.provider, 'moonshot')
    assert.equal(kimi.rawProvider, 'kimi-coding')
    assert.equal(kimi.reasoningEffort, 'xhigh')

    const fastOpenai = normalizePiModelAndProvider('gpt-6.1-sol', 'openai-fast', 'high')
    assert.equal(fastOpenai.provider, 'openai')
    assert.equal(fastOpenai.rawProvider, 'openai-fast')
  })

  it('extracts multi-request turns, compaction usage, and exact/fallback durations', () => {
    const raw = [
      JSON.stringify({
        type: 'session',
        version: 3,
        id: 'pi-sess-1',
        timestamp: '2026-10-14T15:23:21.000Z',
        cwd: '/tmp/pi-workspace',
      }),
      JSON.stringify({
        type: 'thinking_level_change',
        id: 'th-1',
        timestamp: '2026-10-14T15:23:22.000Z',
        thinkingLevel: 'max',
      }),
      JSON.stringify({
        type: 'message',
        id: 'u-1',
        timestamp: '2026-10-14T15:23:50.000Z',
        message: { role: 'user', content: 'Inspect repo', timestamp: 1791991430000 },
      }),
      JSON.stringify({
        type: 'message',
        id: 'a-1',
        parentId: 'u-1',
        timestamp: '2026-10-14T15:23:58.660Z',
        message: {
          role: 'assistant',
          api: 'openai-responses',
          provider: 'openai',
          model: 'gpt-6.1-sol',
          stopReason: 'toolUse',
          timestamp: 1791991430000,
          responseId: 'resp_pi_1',
          durationMs: 8660,
          thinkingLevel: 'low',
          usage: {
            input: 1740,
            output: 44,
            cacheRead: 0,
            cacheWrite: 0,
            reasoning: 0,
            totalTokens: 1784,
          },
        },
      }),
      // Older-style assistant message without durationMs: falls back to entry.timestamp - message.timestamp.
      JSON.stringify({
        type: 'message',
        id: 'a-2',
        parentId: 'a-1',
        timestamp: '2026-10-14T15:24:05.000Z',
        message: {
          role: 'assistant',
          api: 'anthropic-messages',
          provider: 'kimi-coding',
          model: 'k3',
          stopReason: 'stop',
          timestamp: Date.parse('2026-10-14T15:24:00.000Z'),
          usage: {
            input: 3000,
            output: 200,
            cacheRead: 1024,
            cacheWrite: 0,
            reasoning: 80,
            totalTokens: 4224,
          },
        },
      }),
      JSON.stringify({
        type: 'compaction',
        id: 'cmp-1',
        parentId: 'a-2',
        timestamp: '2026-10-14T15:24:10.000Z',
        model: 'k3',
        provider: 'kimi-coding',
        usage: {
          input: 5000,
          output: 300,
          cacheRead: 2000,
          cacheWrite: 0,
          reasoning: 50,
          totalTokens: 7300,
        },
      }),
    ].join('\n')

    const extracted = extractTurnsFromPiSession(parsePiSessionContent(raw))
    assert.equal(extracted.turns.length, 1)
    const turn = extracted.turns[0]!
    assert.equal(turn.harness, 'pi')
    assert.equal(turn.sessionId, 'pi-sess-1')
    assert.equal(turn.turnId, 'pi-sess-1:u-1')
    assert.equal(turn.status, 'completed')
    assert.equal(turn.requests.length, 3)

    assert.equal(turn.requests[0]?.durationMs, 8660)
    assert.equal(turn.requests[0]?.stopReason, 'tool_use')
    assert.equal(turn.requests[0]?.reasoningEffort, 'low')

    assert.equal(turn.requests[1]?.durationMs, 5000)
    assert.equal(turn.requests[1]?.stopReason, 'end_turn')
    assert.equal(turn.requests[1]?.provider, 'moonshot')
    assert.equal(turn.requests[1]?.reasoningEffort, 'max')
    assert.equal(turn.requests[1]?.usage.reasoningTokens, 80)

    assert.equal(turn.requests[2]?.type, 'compact')
    assert.equal(turn.requests[2]?.usage.inputTokens, 5000)
    assert.equal(turn.requests[2]?.usage.cacheReadTokens, 2000)
  })

  it('installs/uninstalls auto-discovered Pi extension, handles live hook and offline sync', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-pi-test-'))
    try {
      const agentDir = path.join(tmpDir, '.pi', 'agent')
      const adapter = createPiAdapter({ agentDir, binaryName: null })

      const installRes = await adapter.install({
        nodePath: process.execPath,
        cliEntryPath: path.join(tmpDir, 'bin.js'),
      })
      assert.equal(installRes.installed, true)
      const extPath = adapter.getExtensionPath()
      assert.ok(existsSync(extPath))
      const extCode = await readFile(extPath, 'utf8')
      assert.ok(extCode.includes(PI_EXTENSION_MARKER))

      const status = await adapter.getStatus()
      assert.equal(status.installed, true)
      assert.equal(status.detected, true)

      const sessionsDir = path.join(agentDir, 'sessions', '--tmp-demo--')
      await mkdir(sessionsDir, { recursive: true })
      const sessionFile = path.join(sessionsDir, '2026-12-27T01-00-00-000Z_pi-live-1.jsonl')
      await writeFile(
        sessionFile,
        [
          JSON.stringify({
            type: 'session',
            version: 3,
            id: 'pi-live-1',
            timestamp: '2026-12-27T01:00:00.000Z',
            cwd: '/tmp/demo',
          }),
          JSON.stringify({
            type: 'message',
            id: 'u-live',
            timestamp: '2026-12-27T01:00:01.000Z',
            message: { role: 'user', content: 'hi', timestamp: Date.parse('2026-12-27T01:00:01.000Z') },
          }),
          JSON.stringify({
            type: 'message',
            id: 'a-live',
            timestamp: '2026-12-27T01:00:04.000Z',
            message: {
              role: 'assistant',
              provider: 'openai',
              model: 'gpt-6.1-sol',
              stopReason: 'stop',
              timestamp: Date.parse('2026-12-27T01:00:01.200Z'),
              durationMs: 2800,
              usage: { input: 100, output: 30, cacheRead: 200, cacheWrite: 0, reasoning: 10, totalTokens: 330 },
            },
          }),
        ].join('\n'),
        'utf8'
      )

      const cursorStore = new FileCursorStore(path.join(tmpDir, 'cursors'))
      const hookOut = await adapter.handleHook({
        event: 'agent_end',
        rawStdin: JSON.stringify({
          event: 'agent_end',
          sessionId: 'pi-live-1',
          sessionFile,
          cwd: '/tmp/demo',
        }),
        cliCommand: { nodePath: process.execPath, cliEntryPath: path.join(tmpDir, 'bin.js') },
        config: dummyConfig,
        cursorStore,
        logger: noopLogger,
        now: new Date('2026-12-27T01:00:05.000Z'),
      })
      assert.deepEqual(hookOut.stdoutJson, {})
      assert.equal(hookOut.turns.length, 1)
      assert.equal(hookOut.turns[0]?.harness, 'pi')
      assert.equal(hookOut.turns[0]?.requests[0]?.usage.inputTokens, 100)
      assert.equal(hookOut.turns[0]?.requests[0]?.usage.cacheReadTokens, 200)
      await cursorStore.setSessions(adapter.id, hookOut.cursorUpdates!)

      // Offline sync skips already reported turns unless includeReported=true.
      const syncEmpty = await adapter.collectTurns({}, { cursorStore, logger: noopLogger })
      assert.equal(syncEmpty.scannedSessions, 1)
      assert.equal(syncEmpty.turns.length, 0)

      const syncAll = await adapter.collectTurns({ includeReported: true }, { cursorStore, logger: noopLogger })
      assert.equal(syncAll.turns.length, 1)

      const uninstallRes = await adapter.uninstall()
      assert.equal(uninstallRes.removed, true)
      assert.equal(existsSync(extPath), false)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('skips copied ancestor turns from parentSession on forked sessions while inheriting thinking/model state', () => {
    const lines = parsePiSessionContent(
      [
        JSON.stringify({
          type: 'session',
          version: 3,
          id: 'pi-fork-child',
          timestamp: '2026-12-27T02:00:00.000Z',
          cwd: '/tmp/fork-demo',
          parentSession: '/tmp/pi-parent.jsonl',
        }),
        JSON.stringify({
          type: 'thinking_level_change',
          id: 't-ancestor',
          timestamp: '2026-12-27T01:00:00.000Z',
          thinkingLevel: 'high',
        }),
        JSON.stringify({
          type: 'message',
          id: 'u-ancestor',
          timestamp: '2026-12-27T01:00:01.000Z',
          message: { role: 'user', timestamp: Date.parse('2026-12-27T01:00:01.000Z') },
        }),
        JSON.stringify({
          type: 'message',
          id: 'a-ancestor',
          timestamp: '2026-12-27T01:00:05.000Z',
          message: {
            role: 'assistant',
            provider: 'openai',
            model: 'gpt-6-astra',
            stopReason: 'stop',
            durationMs: 4000,
            timestamp: Date.parse('2026-12-27T01:00:01.000Z'),
            usage: { input: 999, output: 111, cacheRead: 0, cacheWrite: 0, totalTokens: 1110 },
          },
        }),
        JSON.stringify({
          type: 'message',
          id: 'u-child',
          timestamp: '2026-12-27T02:01:00.000Z',
          message: { role: 'user', timestamp: Date.parse('2026-12-27T02:01:00.000Z') },
        }),
        JSON.stringify({
          type: 'message',
          id: 'a-child',
          timestamp: '2026-12-27T02:01:03.000Z',
          message: {
            role: 'assistant',
            provider: 'openai',
            model: 'gpt-6-astra',
            stopReason: 'stop',
            durationMs: 3000,
            timestamp: Date.parse('2026-12-27T02:01:00.000Z'),
            usage: { input: 50, output: 25, cacheRead: 100, cacheWrite: 0, totalTokens: 175 },
          },
        }),
      ].join('\n')
    )

    const result = extractTurnsFromPiSession(lines, { finalizeLastTurn: true })
    assert.equal(result.turns.length, 1)
    assert.equal(result.turns[0]?.turnId, 'pi-fork-child:u-child')
    assert.equal(result.turns[0]?.requests[0]?.usage.inputTokens, 50)
    assert.equal(result.turns[0]?.requests[0]?.reasoningEffort, 'high')
  })
})
