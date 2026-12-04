const test = require('node:test')
const assert = require('node:assert/strict')
const {
  resolveInterval,
  resolveKeepAliveUrl,
  startKeepAlive,
  startHeartbeat,
  startMemoryGuard,
  memoryCritical,
  formatUptime,
  DEFAULT_KEEP_ALIVE_MS
} = require('../src/lib/keep-alive')

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('a schedule setting keeps an explicit 0 and ignores a blank one', () => {
  assert.equal(resolveInterval({}, 'KEEP_ALIVE_INTERVAL_MS', 240000), 240000)
  assert.equal(resolveInterval({ KEEP_ALIVE_INTERVAL_MS: '  ' }, 'KEEP_ALIVE_INTERVAL_MS', 240000), 240000)
  assert.equal(resolveInterval({ KEEP_ALIVE_INTERVAL_MS: '0' }, 'KEEP_ALIVE_INTERVAL_MS', 240000), 0)
  assert.equal(resolveInterval({ KEEP_ALIVE_INTERVAL_MS: '60000' }, 'KEEP_ALIVE_INTERVAL_MS', 240000), 60000)
  assert.equal(resolveInterval({ KEEP_ALIVE_INTERVAL_MS: 'soon' }, 'KEEP_ALIVE_INTERVAL_MS', 240000), 240000)
})

test('the bot pings its own public health address to stay awake', () => {
  assert.equal(resolveKeepAliveUrl({ RENDER_EXTERNAL_URL: 'https://cyberdoggames.onrender.com/' }), 'https://cyberdoggames.onrender.com/health')
  assert.equal(resolveKeepAliveUrl({ KEEP_ALIVE_URL: 'https://example.com/beat' }), 'https://example.com/beat')
  assert.equal(resolveKeepAliveUrl({}, 10000), 'http://127.0.0.1:10000/health')
  assert.equal(resolveKeepAliveUrl({}), '')
})

test('keep-alive pings again after a failed ping instead of stopping', async () => {
  let calls = 0
  const beat = startKeepAlive({
    url: 'https://cyberdoggames.onrender.com/health',
    intervalMs: 5,
    fetchImpl: async () => { calls++; if (calls === 1) throw new Error('host asleep'); return { ok: true } },
    log: { warn() {}, log() {} }
  })
  await wait(40)
  clearInterval(beat)
  assert.ok(calls >= 2, `expected more than one ping, got ${calls}`)
})

test('keep-alive is off without an address, without a schedule, or without fetch', () => {
  assert.equal(startKeepAlive({ url: '', intervalMs: 1000 }), null)
  assert.equal(startKeepAlive({ url: 'https://x/health', intervalMs: 0 }), null)
  assert.equal(startKeepAlive({ url: 'https://x/health', intervalMs: 1000, fetchImpl: null }), null)
  assert.equal(DEFAULT_KEEP_ALIVE_MS, 240000)
})

test('the heartbeat logs one alive line with the bot status', async () => {
  const lines = []
  const beat = startHeartbeat({
    intervalMs: 5,
    status: () => 'sessions 2, game service up',
    uptimeMs: () => 90000,
    log: { log: (m) => lines.push(m) }
  })
  await wait(20)
  clearInterval(beat)
  assert.ok(lines.length >= 1)
  assert.ok(lines[0].includes('1m 30s'), lines[0])
  assert.ok(lines[0].includes('sessions 2'), lines[0])
})

test('memory is critical only near the real heap or container limit', () => {
  assert.equal(memoryCritical({ heapUsed: 500, heapLimit: 1000, rss: 10, limitBytes: 1000 }), false)
  assert.equal(memoryCritical({ heapUsed: 930, heapLimit: 1000, rss: 10, limitBytes: 1000 }), true)
  assert.equal(memoryCritical({ heapUsed: 10, heapLimit: 1000, rss: 930, limitBytes: 1000 }), true)
  // A high used/allocated ratio is normal because V8 grows heapTotal on demand.
  assert.equal(memoryCritical({ heapUsed: 95, heapTotal: 100, heapLimit: 10000, rss: 10, limitBytes: 1000 }), false)
  // With no known container limit, a big RSS alone must not restart a healthy bot.
  assert.equal(memoryCritical({ heapUsed: 10, heapLimit: 1000, rss: 9999, limitBytes: 0 }), false)
})

test('the memory guard asks the bot to restart exactly once', async () => {
  let fired = 0
  const beat = startMemoryGuard({
    intervalMs: 5,
    limitBytes: 1000,
    usage: () => ({ heapUsed: 990, heapLimit: 1000, rss: 990 }),
    onCritical: () => { fired++ },
    log: { warn() {}, log() {}, error() {} }
  })
  await wait(40)
  clearInterval(beat)
  assert.equal(fired, 1)
})

test('the memory guard leaves a healthy bot alone', async () => {
  let fired = 0
  const beat = startMemoryGuard({
    intervalMs: 5,
    limitBytes: 1000,
    usage: () => ({ heapUsed: 100, heapLimit: 1000, rss: 100 }),
    onCritical: () => { fired++ },
    log: { warn() {}, log() {}, error() {} }
  })
  await wait(30)
  clearInterval(beat)
  assert.equal(fired, 0)
})

test('uptime reads as hours and minutes', () => {
  assert.equal(formatUptime(3 * 3600000 + 12 * 60000), '3h 12m')
  assert.equal(formatUptime(90000), '1m 30s')
  assert.equal(formatUptime(5000), '5s')
})
