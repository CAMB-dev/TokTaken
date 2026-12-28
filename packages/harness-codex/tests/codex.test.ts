import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import {
  FileCursorStore,
  FileRealtimeCursorStore,
  type ReporterLogger,
  type ResolvedReporterConfig,
} from '@toktaken/harness-core'
import {
  classifyCodexHarness,
  createCodexAdapter,
  extractTurnsFromRollout,
  mapCodexUsage,
  parseRolloutContent,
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

describe('@toktaken/harness-codex', () => {
  it('classifies codex-cli vs codex-app across CLI, Desktop App, VS Code, and T3 Code', () => {
    assert.equal(classifyCodexHarness('cli', 'codex-tui'), 'codex-cli')
    assert.equal(classifyCodexHarness('exec', 'codex_exec'), 'codex-cli')
    assert.equal(classifyCodexHarness('vscode', 'T3 Code'), 'codex-app')
    assert.equal(classifyCodexHarness('vscode', 'codex-tui'), 'codex-app')
    assert.equal(classifyCodexHarness(undefined, 'Codex Desktop'), 'codex-app')
    assert.equal(classifyCodexHarness({ subagent: 'review' }, 'Codex Desktop'), 'codex-app')
    assert.equal(classifyCodexHarness({ subagent: 'review' }, 'codex-tui'), 'codex-cli')
  })

  it('subtracts cached_input_tokens from inclusive input_tokens and keeps reasoning subset of output', () => {
    const mapped = mapCodexUsage({
      input_tokens: 12402,
      cached_input_tokens: 9728,
      cache_write_input_tokens: 0,
      output_tokens: 166,
      reasoning_output_tokens: 41,
      total_tokens: 12568,
    })
    assert.deepEqual(mapped, {
      inputTokens: 2674,
      outputTokens: 166,
      cacheReadTokens: 9728,
      cacheWriteTokens: 0,
      reasoningTokens: 41,
    })

    // Clamps reasoningTokens if a provider ever reports reasoning > output.
    const clamped = mapCodexUsage({
      input_tokens: 500,
      cached_input_tokens: 100,
      output_tokens: 20,
      reasoning_output_tokens: 35,
      total_tokens: 520,
    })
    assert.equal(clamped.inputTokens, 400)
    assert.equal(clamped.reasoningTokens, 20)
  })

  it('extracts multi-request turns, deduplicates token_count against token_usage_record, and maps codex-app', () => {
    const raw = [
      JSON.stringify({
        timestamp: '2026-11-23T11:56:02.000Z',
        type: 'session_meta',
        payload: {
          id: 'sess-codex-app-1',
          cwd: '/tmp/demo-repo',
          originator: 'T3 Code',
          cli_version: '0.171.0',
          source: 'vscode',
          model_provider: 'custom',
        },
      }),
      JSON.stringify({
        timestamp: '2026-11-23T11:56:03.000Z',
        type: 'event_msg',
        payload: {
          type: 'task_started',
          turn_id: 'turn-1',
          started_at: 1795434963,
        },
      }),
      JSON.stringify({
        timestamp: '2026-11-23T11:56:03.050Z',
        type: 'turn_context',
        payload: {
          turn_id: 'turn-1',
          cwd: '/tmp/demo-repo',
          model: 'gpt-6.2-sol',
          effort: 'high',
        },
      }),
      JSON.stringify({
        timestamp: '2026-11-23T11:56:08.000Z',
        type: 'token_usage_record',
        payload: {
          turn_id: 'turn-1',
          response_id: 'resp_1',
          usage: {
            input_tokens: 12000,
            cached_input_tokens: 10000,
            cache_write_input_tokens: 0,
            output_tokens: 120,
            reasoning_output_tokens: 40,
            total_tokens: 12120,
          },
        },
      }),
      // Paired token_count event must NOT be double counted.
      JSON.stringify({
        timestamp: '2026-11-23T11:56:08.001Z',
        type: 'event_msg',
        payload: {
          type: 'token_count',
          info: {
            last_token_usage: {
              input_tokens: 12000,
              cached_input_tokens: 10000,
              output_tokens: 120,
              reasoning_output_tokens: 40,
              total_tokens: 12120,
            },
            total_token_usage: {
              input_tokens: 12000,
              cached_input_tokens: 10000,
              output_tokens: 120,
              reasoning_output_tokens: 40,
              total_tokens: 12120,
            },
          },
        },
      }),
      JSON.stringify({
        timestamp: '2026-11-23T11:56:10.000Z',
        type: 'event_msg',
        payload: {
          type: 'item_completed',
          turn_id: 'turn-1',
        },
      }),
      JSON.stringify({
        timestamp: '2026-11-23T11:56:14.500Z',
        type: 'token_usage_record',
        payload: {
          turn_id: 'turn-1',
          response_id: 'resp_2',
          usage: {
            input_tokens: 15000,
            cached_input_tokens: 12000,
            cache_write_input_tokens: 0,
            output_tokens: 200,
            reasoning_output_tokens: 60,
            total_tokens: 15200,
          },
        },
      }),
      JSON.stringify({
        timestamp: '2026-11-23T11:56:14.550Z',
        type: 'event_msg',
        payload: {
          type: 'task_complete',
          turn_id: 'turn-1',
          started_at: 1795434963,
          completed_at: 1795434974,
          duration_ms: 11550,
          time_to_first_token_ms: 1250,
        },
      }),
    ].join('\n')

    const extracted = extractTurnsFromRollout(parseRolloutContent(raw))
    assert.equal(extracted.turns.length, 1)
    const turn = extracted.turns[0]!
    assert.equal(turn.harness, 'codex-app')
    assert.equal(turn.harnessVersion, '0.171.0')
    assert.equal(turn.sessionId, 'sess-codex-app-1')
    assert.equal(turn.turnId, 'sess-codex-app-1:turn-1')
    assert.equal(turn.durationMs, 11550)
    assert.equal(turn.status, 'completed')
    assert.equal(turn.requests.length, 2)
    assert.equal(turn.requests[0]?.model, 'gpt-6.2-sol')
    assert.equal(turn.requests[0]?.provider, 'openai')
    assert.equal(turn.requests[0]?.reasoningEffort, 'high')
    assert.equal(turn.requests[0]?.ttftMs, 1250)
    assert.equal(turn.requests[0]?.usage.inputTokens, 2000)
    assert.equal(turn.requests[0]?.usage.cacheReadTokens, 10000)
    assert.equal(turn.requests[0]?.usage.outputTokens, 120)
    assert.equal(turn.requests[0]?.usage.reasoningTokens, 40)
    assert.equal(turn.requests[1]?.usage.inputTokens, 3000)
    assert.equal(turn.requests[1]?.durationMs, 4500)
    assert.equal(turn.tags?.originator, 'T3 Code')
  })

  it('falls back to deduplicated token_count events on legacy Codex rollouts without token_usage_record', () => {
    const raw = [
      JSON.stringify({
        timestamp: '2026-09-01T10:00:00.000Z',
        type: 'session_meta',
        payload: {
          id: 'sess-legacy-1',
          cwd: '/tmp/legacy-proj',
          originator: 'codex_cli_rs',
          cli_version: '0.110.0',
          source: 'cli',
        },
      }),
      JSON.stringify({
        timestamp: '2026-09-01T10:00:01.000Z',
        type: 'turn_context',
        payload: { turn_id: 'legacy-turn-1', model: 'gpt-5.3-codex', effort: 'medium' },
      }),
      JSON.stringify({
        timestamp: '2026-09-01T10:00:04.000Z',
        type: 'event_msg',
        payload: {
          type: 'token_count',
          info: {
            last_token_usage: { input_tokens: 4000, cached_input_tokens: 3000, output_tokens: 100, total_tokens: 4100 },
            total_token_usage: { input_tokens: 4000, cached_input_tokens: 3000, output_tokens: 100, total_tokens: 4100 },
          },
        },
      }),
      // Duplicate rate-limit refresh with identical total_token_usage should be ignored.
      JSON.stringify({
        timestamp: '2026-09-01T10:00:04.100Z',
        type: 'event_msg',
        payload: {
          type: 'token_count',
          info: {
            last_token_usage: { input_tokens: 4000, cached_input_tokens: 3000, output_tokens: 100, total_tokens: 4100 },
            total_token_usage: { input_tokens: 4000, cached_input_tokens: 3000, output_tokens: 100, total_tokens: 4100 },
          },
        },
      }),
      JSON.stringify({
        timestamp: '2026-09-01T10:00:05.000Z',
        type: 'event_msg',
        payload: { type: 'turn_aborted', turn_id: 'legacy-turn-1', reason: 'interrupted', duration_ms: 4000 },
      }),
    ].join('\n')

    const extracted = extractTurnsFromRollout(parseRolloutContent(raw))
    assert.equal(extracted.turns.length, 1)
    assert.equal(extracted.turns[0]?.harness, 'codex-cli')
    assert.equal(extracted.turns[0]?.status, 'cancelled')
    assert.equal(extracted.turns[0]?.durationMs, 4000)
    assert.equal(extracted.turns[0]?.requests.length, 1)
    assert.equal(extracted.turns[0]?.requests[0]?.usage.inputTokens, 1000)
    assert.equal(extracted.turns[0]?.requests[0]?.usage.cacheReadTokens, 3000)
  })

  it('installs/uninstalls hooks.json preserving user hooks, handles live Stop hook and offline sync', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-codex-test-'))
    try {
      const codexHome = path.join(tmpDir, '.codex')
      await mkdir(codexHome, { recursive: true })
      const hooksPath = path.join(codexHome, 'hooks.json')
      await writeFile(
        hooksPath,
        JSON.stringify({
          hooks: {
            Stop: [{ hooks: [{ type: 'command', command: 'echo user-hook' }] }],
          },
        }),
        'utf8'
      )

      const adapter = createCodexAdapter({ codexHome, binaryName: null })
      const installResult = await adapter.install({
        nodePath: process.execPath,
        cliEntryPath: path.join(tmpDir, 'bin.js'),
      })
      assert.equal(installResult.installed, true)
      assert.ok(existsSync(adapter.getRunnerPath()))

      const savedHooks = JSON.parse(await readFile(hooksPath, 'utf8')) as {
        hooks: Record<string, Array<{ hooks: Array<{ command: string }> }>>
      }
      assert.equal(savedHooks.hooks.Stop?.length, 2)
      assert.equal(savedHooks.hooks.SubagentStop?.length, 1)
      assert.equal(savedHooks.hooks.SessionEnd?.length, 1)
      assert.equal(savedHooks.hooks.PostToolUse?.length, 1)

      const status = await adapter.getStatus()
      assert.equal(status.installed, true)
      assert.equal(status.detected, true)

      // Create a rollout and verify handleHook + cursor deduplication.
      const sessionDir = path.join(codexHome, 'sessions', '2026', '12', '27')
      await mkdir(sessionDir, { recursive: true })
      const rolloutPath = path.join(sessionDir, 'rollout-2026-12-27T00-00-00-11111111-2222-3333-4444-555555555555.jsonl')
      await writeFile(
        rolloutPath,
        [
          JSON.stringify({
            timestamp: '2026-12-27T00:00:00.000Z',
            type: 'session_meta',
            payload: {
              id: '11111111-2222-3333-4444-555555555555',
              cwd: '/tmp/codex-project',
              originator: 'codex-tui',
              cli_version: '0.171.0',
              source: 'cli',
            },
          }),
          JSON.stringify({
            timestamp: '2026-12-27T00:00:01.000Z',
            type: 'turn_context',
            payload: { turn_id: 't1', model: 'gpt-6.1-sol', effort: 'high' },
          }),
          JSON.stringify({
            timestamp: '2026-12-27T00:00:04.000Z',
            type: 'token_usage_record',
            payload: {
              turn_id: 't1',
              response_id: 'resp_live_1',
              usage: { input_tokens: 2500, cached_input_tokens: 2000, output_tokens: 80, reasoning_output_tokens: 20, total_tokens: 2580 },
            },
          }),
          JSON.stringify({
            timestamp: '2026-12-27T00:00:04.100Z',
            type: 'event_msg',
            payload: { type: 'task_complete', turn_id: 't1', duration_ms: 3100, time_to_first_token_ms: 600 },
          }),
        ].join('\n'),
        'utf8'
      )

      const cursorStore = new FileCursorStore(path.join(tmpDir, 'cursors'))
      const hookOut = await adapter.handleHook({
        event: 'Stop',
        rawStdin: JSON.stringify({
          session_id: '11111111-2222-3333-4444-555555555555',
          transcript_path: rolloutPath,
          cwd: '/tmp/codex-project',
          hook_event_name: 'Stop',
        }),
        cliCommand: { nodePath: process.execPath, cliEntryPath: path.join(tmpDir, 'bin.js') },
        config: dummyConfig,
        cursorStore,
        logger: noopLogger,
        now: new Date('2026-12-27T00:00:05.000Z'),
      })
      assert.deepEqual(hookOut.stdoutJson, {})
      assert.equal(hookOut.turns.length, 1)
      assert.equal(hookOut.turns[0]?.harness, 'codex-cli')
      assert.equal(hookOut.cursorUpdates?.length, 1)
      await cursorStore.setSessions(adapter.id, hookOut.cursorUpdates!)

      // Re-running offline sync without --include-reported sees 0 new turns.
      const syncEmpty = await adapter.collectTurns({}, { cursorStore, logger: noopLogger })
      assert.equal(syncEmpty.scannedSessions, 1)
      assert.equal(syncEmpty.turns.length, 0)

      // With includeReported=true, offline sync collects the turn.
      const syncAll = await adapter.collectTurns({ includeReported: true }, { cursorStore, logger: noopLogger })
      assert.equal(syncAll.turns.length, 1)

      // Uninstall removes only TokTaken hooks and preserves user hooks.
      const uninstallResult = await adapter.uninstall()
      assert.equal(uninstallResult.removed, true)
      assert.equal(existsSync(adapter.getRunnerPath()), false)
      const afterUninstall = JSON.parse(await readFile(hooksPath, 'utf8')) as {
        hooks: Record<string, Array<{ hooks: Array<{ command: string }> }>>
      }
      assert.equal(afterUninstall.hooks.Stop?.length, 1)
      assert.equal(afterUninstall.hooks.Stop?.[0]?.hooks[0]?.command, 'echo user-hook')
      assert.equal(afterUninstall.hooks.SubagentStop, undefined)
      assert.equal(afterUninstall.hooks.PostToolUse, undefined)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('throttles PostToolUse runner with 3s cooldown and incrementally extracts codex-app realtime pulses', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-codex-pulse-'))
    try {
      const codexHome = path.join(tmpDir, '.codex')
      const sessionDir = path.join(codexHome, 'sessions', '2026', '12', '28')
      await mkdir(sessionDir, { recursive: true })
      const sid = 'aaaaaaaa-1111-2222-3333-bbbbbbbbbbbb'
      const rolloutPath = path.join(sessionDir, `rollout-2026-12-28T00-00-00-${sid}.jsonl`)

      await writeFile(
        rolloutPath,
        [
          JSON.stringify({
            timestamp: '2026-12-28T00:00:00.000Z',
            type: 'session_meta',
            payload: {
              id: sid,
              cwd: '/tmp/codex-app-repo',
              originator: 'T3 Code',
              cli_version: '0.171.0',
              source: 'vscode',
            },
          }),
          JSON.stringify({
            timestamp: '2026-12-28T00:00:01.000Z',
            type: 'turn_context',
            payload: { turn_id: 't1', model: 'gpt-6.2-sol', effort: 'high' },
          }),
          JSON.stringify({
            timestamp: '2026-12-28T00:00:03.000Z',
            type: 'token_usage_record',
            payload: {
              turn_id: 't1',
              response_id: 'resp_rt_1',
              usage: {
                input_tokens: 12000,
                cached_input_tokens: 10000,
                cache_write_input_tokens: 0,
                output_tokens: 150,
                reasoning_output_tokens: 50,
                total_tokens: 12150,
              },
            },
          }),
          JSON.stringify({
            timestamp: '2026-12-28T00:00:03.002Z',
            type: 'event_msg',
            payload: {
              type: 'token_count',
              info: {
                last_token_usage: {
                  input_tokens: 12000,
                  cached_input_tokens: 10000,
                  output_tokens: 150,
                  total_tokens: 12150,
                },
              },
            },
          }),
        ].join('\n') + '\n',
        'utf8'
      )

      const adapter = createCodexAdapter({ codexHome, binaryName: null })
      const cursorStore = new FileCursorStore(path.join(tmpDir, 'cursors'))
      const realtimeCursorStore = new FileRealtimeCursorStore(path.join(tmpDir, 'rt-cursors'))

      const pulse1 = await adapter.handleHook({
        event: 'PostToolUse',
        rawStdin: JSON.stringify({
          session_id: sid,
          transcript_path: rolloutPath,
          hook_event_name: 'PostToolUse',
        }),
        cliCommand: { nodePath: process.execPath, cliEntryPath: path.join(tmpDir, 'bin.js') },
        config: dummyConfig,
        cursorStore,
        realtimeCursorStore,
        logger: noopLogger,
        now: new Date('2026-12-28T00:00:04.000Z'),
      })

      assert.deepEqual(pulse1.stdoutJson, {})
      assert.equal(pulse1.turns.length, 0)
      assert.equal(pulse1.realtime?.length, 1)
      assert.equal(pulse1.realtime?.[0]?.harness, 'codex-app')
      assert.equal(pulse1.realtime?.[0]?.projectKey, 'codex-app-repo')
      assert.deepEqual(pulse1.realtime?.[0]?.requests, [
        {
          requestId: `${sid}:resp_rt_1`,
          model: 'gpt-6.2-sol',
          inputTokens: 2000,
          outputTokens: 150,
          cacheReadTokens: 10000,
          occurredAt: '2026-12-28T00:00:03.000Z',
        },
      ])
      await realtimeCursorStore.setMany(adapter.id, pulse1.realtimeCursorUpdates ?? [])
      assert.equal(await cursorStore.getSession(adapter.id, sid), null)

      // Append a second response without repeating session_meta/turn_context -> retains codex-app & model!
      await appendFile(
        rolloutPath,
        `${JSON.stringify({
          timestamp: '2026-12-28T00:00:06.000Z',
          type: 'token_usage_record',
          payload: {
            turn_id: 't1',
            response_id: 'resp_rt_2',
            usage: {
              input_tokens: 14000,
              cached_input_tokens: 11500,
              output_tokens: 90,
              total_tokens: 14090,
            },
          },
        })}\n`,
        'utf8'
      )

      const pulse2 = await adapter.handleHook({
        event: 'PostToolUse',
        rawStdin: JSON.stringify({
          session_id: sid,
          transcript_path: rolloutPath,
          hook_event_name: 'PostToolUse',
        }),
        cliCommand: { nodePath: process.execPath, cliEntryPath: path.join(tmpDir, 'bin.js') },
        config: dummyConfig,
        cursorStore,
        realtimeCursorStore,
        logger: noopLogger,
        now: new Date('2026-12-28T00:00:07.000Z'),
      })
      assert.equal(pulse2.realtime?.[0]?.harness, 'codex-app')
      assert.equal(pulse2.realtime?.[0]?.requests.length, 1)
      assert.equal(pulse2.realtime?.[0]?.requests[0]?.requestId, `${sid}:resp_rt_2`)
      assert.equal(pulse2.realtime?.[0]?.requests[0]?.model, 'gpt-6.2-sol')
      assert.equal(pulse2.realtime?.[0]?.requests[0]?.inputTokens, 2500)

      // Verify runner script 3-second cooldown on burst PostToolUse calls.
      const counterFile = path.join(tmpDir, 'codex-pulse-count.log')
      const stampFile = path.join(tmpDir, 'codex-pulse.ts')
      const fakeCli = path.join(tmpDir, 'count-cli.js')
      await writeFile(path.join(tmpDir, 'package.json'), '{"type":"commonjs"}')
      await writeFile(
        fakeCli,
        `require('fs').appendFileSync(${JSON.stringify(counterFile)}, 'hit\\n')\n`
      )
      await adapter.install({ nodePath: process.execPath, cliEntryPath: fakeCli })
      const runner = adapter.getRunnerPath()
      const env = { ...process.env, TOKTAKEN_PULSE_STAMP_FILE: stampFile }
      assert.equal(execFileSync('sh', [runner, 'PostToolUse'], { input: '{}', env }).toString(), '{}\n')
      assert.equal(execFileSync('sh', [runner, 'PostToolUse'], { input: '{}', env }).toString(), '{}\n')
      await new Promise((r) => setTimeout(r, 120))
      const hits = (await readFile(counterFile, 'utf8')).trim().split('\n').filter(Boolean)
      assert.equal(hits.length, 1)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })
})
