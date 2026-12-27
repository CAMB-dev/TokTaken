import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { describe, it } from 'node:test'
import {
  readStoredConfig,
  resolveReporterPaths,
  updateStoredConfig,
} from '@toktaken/harness-core'
import {
  createDefaultHarnessRegistry,
  runCli,
  runConfirmPrompt,
  runMultiSelectPrompt,
  type MultiSelectPromptOptions,
  type PromptAdapter,
  type TerminalInputStream,
  type TerminalOutputStream,
} from '../src/index.js'

interface ScriptedPromptOptions {
  texts?: string[]
  confirms?: boolean[]
  multiSelects?: string[][]
}

function createScriptedPrompts(script: ScriptedPromptOptions) {
  const textQueue = [...(script.texts ?? [])]
  const confirmQueue = [...(script.confirms ?? [])]
  const multiSelectQueue = [...(script.multiSelects ?? [])]
  const seenMultiSelectOptions: MultiSelectPromptOptions<string>[] = []

  const adapter: PromptAdapter = {
    isInteractive: true,
    async text(options) {
      const next = textQueue.shift()
      if (next === undefined) {
        throw new Error(`Unexpected text prompt: ${options.message}`)
      }
      const resolved = next || options.defaultValue || ''
      if (options.validate) {
        const err = options.validate(resolved)
        if (err) throw new Error(`Validation failed in test script: ${err}`)
      }
      return resolved
    },
    async confirm(options) {
      const next = confirmQueue.shift()
      if (next === undefined) {
        throw new Error(`Unexpected confirm prompt: ${options.message}`)
      }
      return next
    },
    async multiSelect<T extends string = string>(options: MultiSelectPromptOptions<T>) {
      seenMultiSelectOptions.push(options as unknown as MultiSelectPromptOptions<string>)
      const next = multiSelectQueue.shift()
      if (next === undefined) {
        throw new Error(`Unexpected multiSelect prompt: ${options.message}`)
      }
      return next as T[]
    },
  }

  return { adapter, seenMultiSelectOptions }
}

function createMockDeviceAuthFetch(options: {
  expectedCode: string
  deviceKey: string
  deviceName?: string
}) {
  let savedChallenge = ''
  let savedToken = ''
  const calls: Array<{ url: string; body: Record<string, unknown> }> = []

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
    calls.push({ url, body })

    if (url.endsWith('/api/v1/device-auth/sessions')) {
      savedChallenge = String(body.codeChallenge ?? '')
      savedToken = 'tok_session_1234567890abcdef'
      return new Response(
        JSON.stringify({
          data: {
            sessionToken: savedToken,
            authorizePath: `/authorize/device/${savedToken}`,
            authorizeUrl: `http://localhost:3000/authorize/device/${savedToken}`,
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } }
      )
    }

    if (url.endsWith('/api/v1/device-auth/exchange')) {
      const verifier = String(body.codeVerifier ?? '')
      const challengeCheck = createHash('sha256').update(verifier, 'utf8').digest('base64url')
      const code = String(body.authorizationCode ?? '')
      if (body.sessionToken !== savedToken || challengeCheck !== savedChallenge || code !== options.expectedCode) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'E_DEVICE_AUTH_CODE_INVALID',
              message: 'Invalid authorization code or verifier.',
            },
          }),
          { status: 400, headers: { 'content-type': 'application/json' } }
        )
      }

      return new Response(
        JSON.stringify({
          data: {
            device: {
              id: '11111111-2222-3333-4444-555555555555',
              name: options.deviceName ?? 'Workstation',
              kind: 'server',
              description: null,
              status: 'active',
              scopeType: 'personal',
              organizationId: null,
              keyPrefix: options.deviceKey.slice(0, 15),
              keyRotatedAt: null,
              lastSeenAt: null,
              revokedAt: null,
              createdAt: new Date().toISOString(),
              updatedAt: null,
            },
            deviceKey: options.deviceKey,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    }

    return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } }), {
      status: 404,
      headers: { 'content-type': 'application/json' },
    })
  }

  return { fetchImpl, calls }
}

describe('toktaken interactive OAuth setup wizard', () => {
  it('runs first-time OAuth URL generation, retries bad code, exchanges real key, and installs selected harnesses', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-wizard-first-'))
    try {
      const env = {
        TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
        TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
      }
      const paths = resolveReporterPaths({ env })
      const registry = createDefaultHarnessRegistry({ homeDir: tmpDir })
      const mock = createMockDeviceAuthFetch({
        expectedCode: 'tt_auth_valid_one_time_code_1234',
        deviceKey: 'tt_dev_real_secret_key_from_exchange_9876543210',
        deviceName: 'My Dev Box',
      })
      const { adapter: prompts } = createScriptedPrompts({
        texts: [
          'http://127.0.0.1:3333',
          'tt_auth_typo_code_00000000',
          'tt_auth_valid_one_time_code_1234',
        ],
        multiSelects: [['antigravity-cli', 'claude-code']],
      })

      let stdout = ''
      let stderr = ''
      const exitCode = await runCli({
        argv: [],
        registry,
        paths,
        env,
        prompts,
        fetchImpl: mock.fetchImpl,
        cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
        stdout: (chunk) => {
          stdout += chunk
        },
        stderr: (chunk) => {
          stderr += chunk
        },
      })

      assert.equal(exitCode, 0)
      assert.match(stdout, /http:\/\/localhost:3000\/authorize\/device\/tok_session_1234567890abcdef/)
      assert.match(stderr, /授权凭证不正确/)
      assert.match(stdout, /My Dev Box/)
      assert.match(stdout, /\[antigravity-cli\] 已配置/)
      assert.match(stdout, /\[claude-code\] 已配置/)

      const saved = await readStoredConfig(paths)
      assert.equal(saved.apiUrl, 'http://127.0.0.1:3333')
      assert.equal(saved.deviceKey, 'tt_dev_real_secret_key_from_exchange_9876543210')

      const agyStatus = await registry.require('antigravity-cli').getStatus()
      const ccStatus = await registry.require('claude-code').getStatus()
      assert.equal(agyStatus.installed, true)
      assert.equal(ccStatus.installed, true)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('asks whether to replace existing credentials on re-run; keeping them jumps directly to harness multi-select', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-wizard-keep-'))
    try {
      const env = {
        TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
        TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
      }
      const paths = resolveReporterPaths({ env })
      const registry = createDefaultHarnessRegistry({ homeDir: tmpDir })

      await updateStoredConfig(
        {
          apiUrl: 'http://127.0.0.1:3333',
          deviceKey: 'tt_dev_existing_persistent_key_1234567890abcdef',
        },
        paths
      )
      await registry.require('antigravity-cli').install({
        nodePath: process.execPath,
        cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
      })

      const mock = createMockDeviceAuthFetch({
        expectedCode: 'unused',
        deviceKey: 'unused',
      })

      // Answer "No" (false) to replacing credentials, then uncheck antigravity-cli and select claude-code
      const { adapter: prompts, seenMultiSelectOptions } = createScriptedPrompts({
        confirms: [false],
        multiSelects: [['claude-code']],
      })

      let stdout = ''
      const exitCode = await runCli({
        argv: ['install'],
        registry,
        paths,
        env,
        prompts,
        fetchImpl: mock.fetchImpl,
        cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
        stdout: (chunk) => {
          stdout += chunk
        },
      })

      assert.equal(exitCode, 0)
      assert.equal(mock.calls.length, 0)
      assert.match(stdout, /保留当前凭证/)

      // Verify previously installed harness was pre-checked in the multi-select UI
      const agyOpt = seenMultiSelectOptions[0]?.options.find((o) => o.value === 'antigravity-cli')
      const ccOpt = seenMultiSelectOptions[0]?.options.find((o) => o.value === 'claude-code')
      assert.equal(agyOpt?.checked, true)
      assert.equal(ccOpt?.checked, false)

      // Unchecked previously-installed harness is removed; newly checked harness is installed
      assert.equal((await registry.require('antigravity-cli').getStatus()).installed, false)
      assert.equal((await registry.require('claude-code').getStatus()).installed, true)

      const saved = await readStoredConfig(paths)
      assert.equal(saved.deviceKey, 'tt_dev_existing_persistent_key_1234567890abcdef')
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('allows replacing existing credentials when user confirms Yes on `toktaken config`', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-wizard-replace-'))
    try {
      const env = {
        TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
        TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
      }
      const paths = resolveReporterPaths({ env })
      const registry = createDefaultHarnessRegistry({ homeDir: tmpDir })

      await updateStoredConfig(
        {
          apiUrl: 'http://old.example:3333',
          deviceKey: 'tt_dev_old_key_1234567890abcdef1234567890',
        },
        paths
      )

      const mock = createMockDeviceAuthFetch({
        expectedCode: 'tt_auth_new_exchange_code_9999',
        deviceKey: 'tt_dev_new_replaced_device_key_9999999999',
        deviceName: 'Replaced Device',
      })

      const { adapter: prompts } = createScriptedPrompts({
        confirms: [true],
        texts: ['https://telemetry.example.com', 'tt_auth_new_exchange_code_9999'],
        multiSelects: [['claude-code']],
      })

      const exitCode = await runCli({
        argv: ['config'],
        registry,
        paths,
        env,
        prompts,
        fetchImpl: mock.fetchImpl,
        cliEntryPath: path.join(tmpDir, 'fake-bin.js'),
        stdout: () => {},
      })

      assert.equal(exitCode, 0)
      const saved = await readStoredConfig(paths)
      assert.equal(saved.apiUrl, 'https://telemetry.example.com')
      assert.equal(saved.deviceKey, 'tt_dev_new_replaced_device_key_9999999999')
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('handles Space toggle, arrow navigation, and Enter confirm in terminal multi-select and confirm prompts', async () => {
    const input = new PassThrough() as PassThrough & TerminalInputStream
    const output = new PassThrough() as PassThrough & TerminalOutputStream
    input.isTTY = true
    output.isTTY = false
    input.setRawMode = () => {}

    const multiPromise = runMultiSelectPrompt(
      {
        message: 'Select harnesses',
        options: [
          { value: 'antigravity-cli', label: 'Antigravity CLI', checked: true },
          { value: 'claude-code', label: 'Claude Code', checked: false },
          { value: 'codex-cli', label: 'Codex CLI', checked: false },
        ],
      },
      { input, output }
    )

    // Uncheck first (Space), move down, check second (Space), move down, check third (Space), Enter
    input.write(' ')
    input.write('\x1b[B')
    input.write(' ')
    input.write('\x1b[B')
    input.write(' ')
    input.write('\r')

    const selected = await multiPromise
    assert.deepEqual(selected, ['claude-code', 'codex-cli'])

    const confirmPromise = runConfirmPrompt(
      { message: 'Replace existing credentials?', defaultValue: false },
      { input, output }
    )
    input.write('\x1b[C') // right arrow toggles false -> true
    input.write('\r')
    const confirmed = await confirmPromise
    assert.equal(confirmed, true)
  })

  it('supports interactive OAuth flow via `toktaken upstream add staging` while preserving existing primary upstream', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'toktaken-wizard-upstream-'))
    try {
      const env = {
        TOKTAKEN_CONFIG_DIR: path.join(tmpDir, 'config'),
        TOKTAKEN_STATE_DIR: path.join(tmpDir, 'state'),
      }
      const paths = resolveReporterPaths({ env })
      const registry = createDefaultHarnessRegistry({ homeDir: tmpDir })

      await updateStoredConfig(
        {
          apiUrl: 'https://prod.example.com',
          deviceKey: 'tt_dev_prod_key_1234567890abcdef',
        },
        paths
      )

      const mock = createMockDeviceAuthFetch({
        expectedCode: 'tt_auth_staging_code_5555',
        deviceKey: 'tt_dev_staging_exchanged_key_5555555555',
        deviceName: 'Staging Box',
      })

      const { adapter: prompts } = createScriptedPrompts({
        texts: ['https://staging.example.com', 'tt_auth_staging_code_5555'],
      })

      let stdout = ''
      const exitCode = await runCli({
        argv: ['upstream', 'add', 'staging'],
        registry,
        paths,
        env,
        prompts,
        fetchImpl: mock.fetchImpl,
        stdout: (chunk) => {
          stdout += chunk
        },
      })

      assert.equal(exitCode, 0)
      assert.match(stdout, /上游名称\s*:\s*staging/)
      const saved = await readStoredConfig(paths)
      assert.equal(saved.upstreams?.length, 2)
      assert.equal(saved.upstreams?.[0]?.name, 'default')
      assert.equal(saved.upstreams?.[0]?.apiUrl, 'https://prod.example.com')
      assert.equal(saved.upstreams?.[1]?.name, 'staging')
      assert.equal(saved.upstreams?.[1]?.apiUrl, 'https://staging.example.com')
      assert.equal(saved.upstreams?.[1]?.deviceKey, 'tt_dev_staging_exchanged_key_5555555555')
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })
})
