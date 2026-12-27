import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { DiskSpoolStore, resolveReporterPaths } from '@toktaken/harness-core'
import { createDefaultHarnessRegistry, runCli } from '../src/index.js'

describe('toktaken CLI', () => {
  it('supports config set/show, install/uninstall, and fail-open hook spooling', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-cli-test-'))
    try {
      const env = {
        TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
        TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
      }
      const paths = resolveReporterPaths({ env })
      const registry = createDefaultHarnessRegistry({ homeDir: tmpDir })

      let output = ''
      const setCode = await runCli({
        argv: ['config', 'set', '--api-url', 'http://127.0.0.1:3333', '--device-key', 'tt_dev_abc123456789'],
        registry,
        paths,
        env,
        stdout: (chunk) => {
          output += chunk
        },
      })
      assert.equal(setCode, 0)
      assert.match(output, /http:\/\/127\.0\.0\.1:3333/)

      let installOut = ''
      const installCode = await runCli({
        argv: ['install', 'antigravity-cli'],
        registry,
        paths,
        env,
        cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
        stdout: (chunk) => {
          installOut += chunk
        },
      })
      assert.equal(installCode, 0)
      assert.match(installOut, /antigravity-cli/)

      // Prepare a synthetic transcript and run `hook antigravity-cli Stop`.
      const convId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
      const logsDir = path.join(
        tmpDir,
        '.gemini',
        'antigravity-cli',
        'brain',
        convId,
        '.system_generated',
        'logs'
      )
      await mkdir(logsDir, { recursive: true })
      const transcriptPath = path.join(logsDir, 'transcript.jsonl')
      await writeFile(
        transcriptPath,
        [
          JSON.stringify({
            step_index: 0,
            type: 'USER_INPUT',
            status: 'DONE',
            created_at: '2026-12-26T00:00:00Z',
          }),
          JSON.stringify({
            step_index: 1,
            type: 'PLANNER_RESPONSE',
            status: 'DONE',
            created_at: '2026-12-26T00:00:01Z',
            model: 'gemini-4-neon-high',
            input_tokens: 500,
            cache_read_tokens: 100,
            output_tokens: 50,
          }),
        ].join('\n'),
        'utf8'
      )

      let hookOut = ''
      const hookCode = await runCli({
        argv: ['hook', 'antigravity-cli', 'Stop'],
        registry,
        paths,
        env: { ...env, TOKTAKEN_DISABLED: 'false' },
        cliEntryPath: path.join(tmpDir, 'nonexistent-cli.js'),
        stdinText: JSON.stringify({
          conversationId: convId,
          transcriptPath,
          terminationReason: 'NO_TOOL_CALL',
        }),
        stdout: (chunk) => {
          hookOut += chunk
        },
      })

      assert.equal(hookCode, 0)
      assert.deepEqual(JSON.parse(hookOut), { decision: 'allow' })

      const spool = new DiskSpoolStore({
        spoolDir: paths.spoolDir,
        deadLetterDir: paths.deadLetterDir,
      })
      const entries = await spool.list()
      assert.equal(entries.length, 1)
      assert.equal(entries[0]?.payload.harness, 'antigravity-cli')
      assert.equal(entries[0]?.payload.requests[0]?.model, 'gemini-4-neon')
      assert.equal(entries[0]?.payload.requests[0]?.reasoningEffort, 'high')
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('registers claude-code and handles install, hook spooling with {} stdout, and uninstall', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-cli-cc-test-'))
    try {
      const env = {
        TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
        TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
      }
      const paths = resolveReporterPaths({ env })
      const registry = createDefaultHarnessRegistry({ homeDir: tmpDir })
      assert.ok(registry.get('claude-code'))

      let installOut = ''
      const installCode = await runCli({
        argv: ['install', 'claude-code'],
        registry,
        paths,
        env,
        cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
        stdout: (chunk) => {
          installOut += chunk
        },
      })
      assert.equal(installCode, 0)
      assert.match(installOut, /\[claude-code\] Installed/)

      const sessionId = '22222222-3333-4444-5555-666666666666'
      const projectDir = path.join(tmpDir, '.claude', 'projects', '-tmp-cc-demo')
      await mkdir(projectDir, { recursive: true })
      const transcriptPath = path.join(projectDir, `${sessionId}.jsonl`)
      await writeFile(
        transcriptPath,
        [
          JSON.stringify({
            type: 'user',
            uuid: 'u-cc-1',
            sessionId,
            timestamp: '2026-12-26T00:00:00.000Z',
            cwd: '/tmp/cc-demo',
            version: '2.1.358',
            message: { role: 'user', content: 'hello' },
          }),
          JSON.stringify({
            type: 'assistant',
            uuid: 'a-cc-1',
            sessionId,
            timestamp: '2026-12-26T00:00:02.000Z',
            effort: 'medium',
            message: {
              id: 'msg_cc_1',
              model: 'claude-opus-5-5',
              stop_reason: 'end_turn',
              usage: {
                input_tokens: 12,
                output_tokens: 80,
                cache_read_input_tokens: 1000,
                cache_creation_input_tokens: 500,
                cache_creation: { ephemeral_5m_input_tokens: 500, ephemeral_1h_input_tokens: 0 },
                output_tokens_details: { thinking_tokens: 20 },
              },
            },
          }),
        ].join('\n'),
        'utf8'
      )

      let hookOut = ''
      const hookCode = await runCli({
        argv: ['hook', 'claude-code', 'Stop'],
        registry,
        paths,
        env: { ...env, TOKTAKEN_DISABLED: 'false' },
        cliEntryPath: path.join(tmpDir, 'nonexistent-cli.js'),
        stdinText: JSON.stringify({
          session_id: sessionId,
          transcript_path: transcriptPath,
          cwd: '/tmp/cc-demo',
          hook_event_name: 'Stop',
        }),
        stdout: (chunk) => {
          hookOut += chunk
        },
      })
      assert.equal(hookCode, 0)
      assert.deepEqual(JSON.parse(hookOut), {})

      const spool = new DiskSpoolStore({
        spoolDir: paths.spoolDir,
        deadLetterDir: paths.deadLetterDir,
      })
      const entries = await spool.list()
      assert.equal(entries.length, 1)
      assert.equal(entries[0]?.payload.harness, 'claude-code')
      assert.equal(entries[0]?.payload.requests[0]?.model, 'claude-opus-5-5')
      assert.equal(entries[0]?.payload.requests[0]?.provider, 'anthropic')
      assert.equal(entries[0]?.payload.requests[0]?.reasoningEffort, 'medium')
      assert.equal(entries[0]?.payload.requests[0]?.usage.cacheWriteTokens, 500)
      assert.deepEqual(entries[0]?.payload.requests[0]?.usage.cacheWriteTiers, [
        { ttlSeconds: 300, tokens: 500 },
      ])

      const uninstallCode = await runCli({
        argv: ['uninstall', 'claude-code'],
        registry,
        paths,
        env,
        stdout: () => {},
      })
      assert.equal(uninstallCode, 0)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('registers codex (with codex-cli/codex-app aliases), pi, and opencode and supports install/uninstall/list', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-cli-new-adapters-'))
    try {
      const env = {
        TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
        TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
      }
      const paths = resolveReporterPaths({ env })
      const registry = createDefaultHarnessRegistry({ homeDir: tmpDir })

      // Verify registry canonical IDs and Codex aliases
      const ids = registry.list().map((adapter) => adapter.id)
      assert.deepEqual(ids, ['antigravity-cli', 'claude-code', 'codex', 'pi', 'opencode'])
      assert.equal(registry.get('codex-cli')?.id, 'codex')
      assert.equal(registry.get('codex-app')?.id, 'codex')
      assert.equal(registry.get('pi')?.id, 'pi')
      assert.equal(registry.get('opencode')?.id, 'opencode')

      let listOut = ''
      const listCode = await runCli({
        argv: ['list'],
        registry,
        paths,
        env,
        stdout: (chunk) => {
          listOut += chunk
        },
      })
      assert.equal(listCode, 0)
      assert.match(listOut, /codex-cli, codex-app/)
      assert.match(listOut, /\bpi\b/)
      assert.match(listOut, /\bopencode\b/)

      // Install via alias `codex-app` resolves to `codex`
      let codexInstallOut = ''
      const codexInstallCode = await runCli({
        argv: ['install', 'codex-app'],
        registry,
        paths,
        env,
        cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
        stdout: (chunk) => {
          codexInstallOut += chunk
        },
      })
      assert.equal(codexInstallCode, 0)
      assert.match(codexInstallOut, /\[codex\] Installed/)

      // Install & uninstall pi and opencode
      for (const harnessId of ['pi', 'opencode']) {
        let out = ''
        const installCode = await runCli({
          argv: ['install', harnessId],
          registry,
          paths,
          env,
          cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
          stdout: (chunk) => {
            out += chunk
          },
        })
        assert.equal(installCode, 0)
        assert.match(out, new RegExp(`\\[${harnessId}\\] Installed`))

        const uninstallCode = await runCli({
          argv: ['uninstall', harnessId],
          registry,
          paths,
          env,
          stdout: () => {},
        })
        assert.equal(uninstallCode, 0)
      }

      const codexUninstallCode = await runCli({
        argv: ['uninstall', 'codex-cli'],
        registry,
        paths,
        env,
        stdout: () => {},
      })
      assert.equal(codexUninstallCode, 0)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })
})
