import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import * as zlib from 'node:zlib'
import { FileCursorStore } from '@toktaken/harness-core'
import { createDeepSeekAdapter } from '../src/index.js'

const skip = typeof zlib.zstdCompressSync !== 'function'
const message = {
  message: {
    content: 'private prompt',
    source: { model: 'deepseek-flash', provider: 'deepseek-official' },
  },
  usage: { inputTokens: 2, outputTokens: 3, cacheReadTokens: 10, totalTokens: 15 },
}
async function fixture(t: TestContext, events: [string, unknown?][], seeded = false) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const header = {
    type: 'session',
    id: 'private-id',
    version: 4,
    isSeeded: seeded,
    origin: seeded ? 'subagent' : 'main',
  }
  const rows = [
    header,
    ...events.map(([type, data = {}], i) => ({ type, data, seq: i + 1, time: 1700000000000 + i })),
  ]
  const file = path.join(root, 'session.v4.jsonl.zstd')
  const frames = rows.map((row) => zlib.zstdCompressSync(JSON.stringify(row) + '\n'))
  await writeFile(file, Buffer.concat(frames))
  const adapter = createDeepSeekAdapter()
  const cursorStore = new FileCursorStore(path.join(root, 'state'))
  const warnings: string[] = []
  const logger = {
    debug() {},
    info() {},
    error() {},
    warn(m: string) {
      warnings.push(m)
    },
  }
  return {
    file,
    frames,
    warnings,
    store: cursorStore,
    scan: (opts = {}) => adapter.collectTurns!({ dataDir: root, ...opts }, { cursorStore, logger }),
  }
}

test(
  'skip inherited requests, retain resumed usage, redact content and honor cursors',
  { skip },
  async (t) => {
    const f = await fixture(
      t,
      [
        ['turn/start'],
        ['assistant/message', message],
        ['turn/end'],
        ['session/end-seed', { inherited: true }],
        ['turn/start'],
        ['assistant/message', message],
        ['assistant/attempt'],
        ['turn/end'],
        ['session/end-seed'],
        ['turn/start'],
        ['assistant/message', message],
      ],
      true
    )
    const result = await f.scan({ sessionId: 'private-id' })
    assert.equal(result.turns.length, 1)
    const turn = result.turns[0]!
    assert.equal(turn.requests.length, 1)
    assert.equal(turn.requests[0]?.type, 'subagent')
    assert.deepEqual(turn.requests[0]?.usage, {
      inputTokens: 2,
      outputTokens: 3,
      cacheReadTokens: 10,
      cacheWriteTokens: 0,
    })
    assert.doesNotMatch(JSON.stringify(result), /private/)
    assert.equal((await f.scan({ since: new Date(0) })).cursorUpdates.length, 0)
    assert.equal((await f.scan({ sessionId: 'different' })).turns.length, 0)
    await f.store.setSessions('deepseek-harness', result.cursorUpdates)
    assert.equal((await f.scan()).turns.length, 0)
    assert.deepEqual((await f.scan({ includeReported: true })).turns, result.turns)
  }
)

test('bound request count and preserve compaction usage and stable IDs', { skip }, async (t) => {
  const events: [string, unknown?][] = [['turn/start']]
  for (let i = 0; i < 500; i++) events.push(['assistant/message', message])
  events.push(
    ['compaction/start'],
    ['compaction/summary', { model: 'deepseek-flash', usage: message.usage }],
    ['turn/end']
  )
  const f = await fixture(t, events)
  const { turns } = await f.scan()
  assert.deepEqual(
    turns.map((turn) => turn.requests.length),
    [500, 1]
  )
  assert.notEqual(turns[0]?.turnId, turns[1]?.turnId)
  assert.equal(turns[1]?.requests[0]?.type, 'compact')
  assert.equal(new Set(turns.flatMap((turn) => turn.requests.map((r) => r.requestId))).size, 501)
  assert.deepEqual((await f.scan()).turns, turns)
})

test('a partial append never checkpoints an unreadable session', { skip }, async (t) => {
  const f = await fixture(t, [['turn/start'], ['assistant/message', message], ['turn/end']])
  await writeFile(f.file, Buffer.concat(f.frames).subarray(0, -1))
  const result = await f.scan()
  assert.equal(result.turns.length, 0)
  assert.equal(result.cursorUpdates.length, 0)
  assert.equal(f.warnings.length, 1)
})
