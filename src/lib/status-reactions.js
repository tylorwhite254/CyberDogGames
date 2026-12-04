'use strict'

// WhatsApp accepts these as status reactions. Keep the list in one place so the
// owner command and the automatic reactor never disagree about what can be used.
const ALLOWED_STATUS_EMOJIS = Object.freeze([
  '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💖', '💘', '💝', '💕', '💞', '💓', '💗', '❣️', '💔',
  '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😎', '🤩', '🥳', '😢', '😭', '😡', '🤯', '🤔', '🙄', '😴', '🤗', '🤭', '🤫',
  '👍', '👎', '👌', '✌️', '🤞', '🙏', '👏', '🙌', '💪', '🤝', '👀', '🧠',
  '🔥', '💯', '✨', '⭐', '🌟', '⚡', '🎉', '🎊', '🎂', '🎁', '🏆', '🥇', '🎯', '🎮', '🎲', '🎵', '🎶', '💃', '🕺', '🐾', '🐶', '🚀', '🌈', '☀️', '🌙', '❄️', '☕', '🍕'
])

function parseStatusEmojis(input, limit = 10) {
  const text = String(input || '').trim()
  if (!text) return []
  const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null
  const parts = segmenter ? [...segmenter.segment(text)].map((part) => part.segment) : Array.from(text)
  return [...new Set(parts.filter((part) => /\p{Extended_Pictographic}/u.test(part)))].slice(0, limit)
}

function allowedStatusEmojiText(prefix = '.') {
  const lines = []
  for (let index = 0; index < ALLOWED_STATUS_EMOJIS.length; index += 12) {
    lines.push(ALLOWED_STATUS_EMOJIS.slice(index, index + 12).join(' '))
  }
  return [
    '*CyberDog Games — status reaction emoji*',
    '',
    ...lines,
    '',
    `Set one: ${prefix}statusemoji 🔥`,
    `Set several (one is picked randomly): ${prefix}statusemoji 🔥 😂 💯`,
    `Restore the default: ${prefix}statusemoji reset`,
    `Reactions work while ${prefix}autolikestatus is on.`
  ].join('\n')
}

function normalizedStatusKey(message) {
  const key = message?.key || {}
  return {
    ...key,
    remoteJid: 'status@broadcast',
    participant: key.participant || key.participantPn || message?.participant || undefined,
    fromMe: false
  }
}

function withTimeout(operation, timeoutMs, label) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs)
  })
  return Promise.race([Promise.resolve().then(operation), timeout]).finally(() => clearTimeout(timer))
}

/**
 * Handle one incoming WhatsApp status without letting a slow view receipt block
 * its reaction (or the normal command pipeline). Returns null for other chats.
 */
async function handleStatusMessage({
  socket,
  message,
  viewEnabled = false,
  likeEnabled = false,
  emoji = '❤️',
  logger = console,
  timeoutMs = 12000
}) {
  if (message?.key?.remoteJid !== 'status@broadcast') return null
  const result = { handled: true, viewed: null, reacted: null }
  if (message.key.fromMe || !message.message) return result

  const key = normalizedStatusKey(message)
  const jobs = []
  const run = (name, operation) => {
    const job = withTimeout(operation, timeoutMs, `Status ${name}`)
      .then(() => { result[name] = true })
      .catch((error) => {
        result[name] = false
        logger.warn?.({ err: error, statusId: key.id || '' }, `Automatic status ${name} failed`)
      })
    jobs.push(job)
  }

  if (viewEnabled) {
    run('viewed', async () => {
      if (typeof socket?.readMessages !== 'function') throw new Error('WhatsApp read-receipt method is unavailable')
      await socket.readMessages([key])
    })
  }
  if (likeEnabled) {
    run('reacted', async () => {
      if (!key.id || !key.participant) throw new Error('Status reaction is missing the message id or author')
      if (typeof socket?.sendMessage !== 'function') throw new Error('WhatsApp send method is unavailable')
      await socket.sendMessage('status@broadcast', {
        react: { text: emoji || '❤️', key }
      })
    })
  }

  await Promise.all(jobs)
  return result
}

module.exports = {
  ALLOWED_STATUS_EMOJIS,
  parseStatusEmojis,
  allowedStatusEmojiText,
  normalizedStatusKey,
  handleStatusMessage
}
