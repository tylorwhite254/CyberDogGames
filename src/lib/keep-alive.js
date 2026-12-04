'use strict'

// Keeps the bot reachable and healthy on its own, so a restart or a crash brings it
// back online without anyone having to deploy it again.
//
//  - keep-alive: pings the service's own public address, so a host that sleeps an idle
//    instance (Render's free plan after ~15 quiet minutes) wakes it and keeps it running.
//  - heartbeat: writes a short "still alive" line to the log between WhatsApp events, so
//    the service log shows the bot is up instead of looking frozen.
//  - memory guard: when memory is nearly full the bot saves its login and exits with a
//    failure code. The host (or the session manager) then starts a clean process again,
//    instead of the bot quietly wedging until somebody redeploys it by hand.

const DEFAULT_KEEP_ALIVE_MS = 4 * 60 * 1000
const DEFAULT_HEARTBEAT_MS = 10 * 60 * 1000
const DEFAULT_MEMORY_CHECK_MS = 60 * 1000
const MEMORY_CRITICAL_FRACTION = 0.92

/**
 * A schedule in milliseconds taken from an environment setting. A blank or unusable
 * value falls back to the default; an explicit 0 is kept so the setting can switch
 * the behaviour off.
 */
function resolveInterval(env = process.env, name = '', fallback = 0) {
  const raw = String(env[name] ?? '').trim()
  if (!raw) return Number(fallback)
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : Number(fallback)
}

/**
 * The address the bot pings to stay awake. A service's own public URL is the only
 * address certain to reach it from outside, which is what stops a sleeping host.
 * Falls back to the local health endpoint when nothing public is configured.
 */
function resolveKeepAliveUrl(env = process.env, port = 0) {
  const configured = String(env.KEEP_ALIVE_URL || '').trim()
  if (configured) return configured
  const external = String(env.RENDER_EXTERNAL_URL || env.PUBLIC_BASE_URL || env.GAME_PUBLIC_BASE || '').trim().replace(/\/+$/, '')
  if (external) return `${external}/health`
  const p = Number(port)
  return p > 0 ? `http://127.0.0.1:${p}/health` : ''
}

/** Pings `url` every `intervalMs`. Returns the timer, or null when switched off. */
function startKeepAlive({ url, intervalMs = DEFAULT_KEEP_ALIVE_MS, fetchImpl = globalThis.fetch, log = console } = {}) {
  const target = String(url || '').trim()
  if (!target || !(Number(intervalMs) > 0) || typeof fetchImpl !== 'function') return null
  const beat = setInterval(() => {
    const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(15000)
      : undefined
    Promise.resolve()
      .then(() => fetchImpl(target, { method: 'GET', signal }))
      .then((response) => {
        if (response && response.ok === false) log.warn?.(`[keep-alive] ${target} answered ${response.status}`)
      })
      .catch(() => {
        // A failed ping is exactly the moment the bot is needed most: stay quiet and try again.
      })
  }, Number(intervalMs))
  beat.unref?.()
  return beat
}

/** "3h 12m" style uptime, short enough to sit on one log line. */
function formatUptime(ms) {
  const total = Math.max(0, Math.floor(Number(ms) || 0))
  const h = Math.floor(total / 3600000)
  const m = Math.floor((total % 3600000) / 60000)
  const s = Math.floor((total % 60000) / 1000)
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m ${s}s`
  return `${s}s`
}

/** Writes one "still alive" log line every `intervalMs`. Returns the timer, or null. */
function startHeartbeat({ intervalMs = DEFAULT_HEARTBEAT_MS, log = console, status = () => '', uptimeMs = () => process.uptime() * 1000 } = {}) {
  if (!(Number(intervalMs) > 0)) return null
  const beat = setInterval(() => {
    const extra = String(status() || '').trim()
    log.log?.(`[alive] up ${formatUptime(uptimeMs())}${extra ? ` — ${extra}` : ''}`)
  }, Number(intervalMs))
  beat.unref?.()
  return beat
}

/**
 * True only near a real memory ceiling. heapTotal is merely the memory V8 has
 * allocated so far (it grows on demand), so heapUsed/heapTotal must not trigger
 * a restart. Compare against V8's actual heap limit and the container ceiling.
 */
function memoryCritical({ heapUsed = 0, heapLimit = 0, rss = 0, limitBytes = 0 } = {}, fraction = MEMORY_CRITICAL_FRACTION) {
  const f = Number(fraction) > 0 && Number(fraction) < 1 ? Number(fraction) : MEMORY_CRITICAL_FRACTION
  const heapCeiling = Number(heapLimit) || 0
  if (heapCeiling > 0 && Number(heapUsed) >= heapCeiling * f) return true
  const limit = Number(limitBytes) || 0
  if (limit > 0 && Number(rss) >= limit * f) return true
  return false
}

/** Memory ceiling of the container in bytes, or 0 when the host reports none. */
function readMemoryLimit() {
  const fs = require('node:fs')
  for (const file of ['/sys/fs/cgroup/memory.max', '/sys/fs/cgroup/memory/memory.limit_in_bytes']) {
    try {
      const raw = fs.readFileSync(file, 'utf8').trim()
      if (!raw || raw === 'max') continue
      const value = Number(raw)
      // cgroup v1 writes a huge number when there is no limit.
      if (Number.isFinite(value) && value > 0 && value < 1e12) return value
    } catch {}
  }
  return 0
}

/** Resident memory of one process in bytes, from /proc (Linux hosts only). */
function processRss(pid) {
  const fs = require('node:fs')
  try {
    const match = /^VmRSS:\s+(\d+) kB$/m.exec(fs.readFileSync(`/proc/${Number(pid)}/status`, 'utf8'))
    return match ? Number(match[1]) * 1024 : 0
  } catch { return 0 }
}

/** Memory used by this process plus the ones the manager started for it. */
function memoryUsed({ pids = [], rss = process.memoryUsage().rss } = {}) {
  const own = Number(rss) || 0
  return [...pids].reduce((sum, pid) => sum + processRss(pid), own)
}

/**
 * Watches memory and calls `onCritical` once when it is nearly full. The caller saves the
 * login and exits with a failure code so the host starts a clean process.
 * Returns the timer, or null when switched off.
 */
function startMemoryGuard({
  intervalMs = DEFAULT_MEMORY_CHECK_MS,
  fraction = MEMORY_CRITICAL_FRACTION,
  onCritical,
  log = console,
  pids = () => [],
  limitBytes = readMemoryLimit(),
  usage = () => ({ ...process.memoryUsage(), heapLimit: require('node:v8').getHeapStatistics().heap_size_limit })
} = {}) {
  if (typeof onCritical !== 'function' || !(Number(intervalMs) > 0)) return null
  let fired = false
  const mb = (n) => Math.round(Math.max(0, Number(n) || 0) / 1048576)
  const beat = setInterval(() => {
    if (fired) return
    const used = usage() || {}
    const rss = memoryUsed({ pids: pids() || [], rss: used.rss })
    if (!memoryCritical({ heapUsed: used.heapUsed, heapLimit: used.heapLimit, rss, limitBytes }, fraction)) return
    fired = true
    clearInterval(beat)
    const limit = Number(limitBytes) || 0
    log.warn?.(`[memory] ${mb(rss)} MB of ${limit ? `${mb(limit)} MB` : 'the heap'} in use — saving the login and restarting the bot for a clean start.`)
    try { onCritical() } catch (error) { log.error?.(`[memory] could not restart the bot: ${error?.message || error}`) }
  }, Number(intervalMs))
  beat.unref?.()
  return beat
}

module.exports = {
  DEFAULT_KEEP_ALIVE_MS,
  DEFAULT_HEARTBEAT_MS,
  DEFAULT_MEMORY_CHECK_MS,
  MEMORY_CRITICAL_FRACTION,
  resolveInterval,
  resolveKeepAliveUrl,
  startKeepAlive,
  startHeartbeat,
  formatUptime,
  memoryCritical,
  memoryUsed,
  readMemoryLimit,
  processRss,
  startMemoryGuard
}
