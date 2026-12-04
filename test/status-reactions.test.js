'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const {
  ALLOWED_STATUS_EMOJIS,
  parseStatusEmojis,
  allowedStatusEmojiText,
  normalizedStatusKey,
  handleStatusMessage
} = require('../src/lib/status-reactions')

const statusMessage = () => ({
  key: {
    id: 'STATUS123',
    remoteJid: 'status@broadcast',
    participant: '263717153261@s.whatsapp.net',
    fromMe: false
  },
  message: { imageMessage: { caption: 'hello' } }
})

test('allowed status emoji list includes common reactions without duplicates', () => {
  for (const emoji of ['❤️', '🔥', '😂', '💯', '🙏', '🎉']) assert.ok(ALLOWED_STATUS_EMOJIS.includes(emoji))
  assert.equal(new Set(ALLOWED_STATUS_EMOJIS).size, ALLOWED_STATUS_EMOJIS.length)
  assert.match(allowedStatusEmojiText('.'), /\.allowedstatusemoji|\.statusemoji 🔥/)
})

test('status emoji parser removes text, deduplicates and limits to ten', () => {
  assert.deepEqual(parseStatusEmojis('hello 🔥 world 😂 🔥 💯'), ['🔥', '😂', '💯'])
  assert.deepEqual(parseStatusEmojis('🔥 🔥 🔥'), ['🔥'])
  assert.equal(parseStatusEmojis('😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉').length, 10)
})

test('status key keeps the author required for a reaction', () => {
  const key = normalizedStatusKey(statusMessage())
  assert.equal(key.remoteJid, 'status@broadcast')
  assert.equal(key.participant, '263717153261@s.whatsapp.net')
  assert.equal(key.id, 'STATUS123')
})

test('status view and reaction run independently with the correct WhatsApp key', async () => {
  const reads = []
  const reactions = []
  const socket = {
    readMessages: async (keys) => { reads.push(keys) },
    sendMessage: async (jid, payload) => { reactions.push({ jid, payload }) }
  }
  const result = await handleStatusMessage({ socket, message: statusMessage(), viewEnabled: true, likeEnabled: true, emoji: '🔥' })
  assert.deepEqual(result, { handled: true, viewed: true, reacted: true })
  assert.equal(reads.length, 1)
  assert.equal(reads[0][0].id, 'STATUS123')
  assert.equal(reactions.length, 1)
  assert.equal(reactions[0].jid, 'status@broadcast')
  assert.equal(reactions[0].payload.react.text, '🔥')
  assert.equal(reactions[0].payload.react.key.participant, '263717153261@s.whatsapp.net')
})

test('a failed status view does not stop the reaction or escape as a crash', async () => {
  let reacted = false
  const warnings = []
  const result = await handleStatusMessage({
    socket: {
      readMessages: async () => { throw new Error('receipt failed') },
      sendMessage: async () => { reacted = true }
    },
    message: statusMessage(),
    viewEnabled: true,
    likeEnabled: true,
    logger: { warn: (...args) => warnings.push(args) }
  })
  assert.equal(result.viewed, false)
  assert.equal(result.reacted, true)
  assert.equal(reacted, true)
  assert.equal(warnings.length, 1)
})

test('disabled status automation sends no receipts or reactions', async () => {
  let calls = 0
  const result = await handleStatusMessage({
    socket: { readMessages: async () => { calls++ }, sendMessage: async () => { calls++ } },
    message: statusMessage(),
    viewEnabled: false,
    likeEnabled: false
  })
  assert.deepEqual(result, { handled: true, viewed: null, reacted: null })
  assert.equal(calls, 0)
})

test('.allowedstatusemoji replies with the choices and setup instructions', async () => {
  const replies = []
  const plugin = require('../src/plugins/allowedstatusemoji')
  await plugin.execute({
    socket: { sendMessage: async (jid, payload) => replies.push({ jid, payload }) },
    jid: '263717153261@s.whatsapp.net',
    prefix: '.',
    message: { key: { id: 'CMD1' } }
  })
  assert.equal(replies.length, 1)
  assert.match(replies[0].payload.text, /❤️/)
  assert.match(replies[0].payload.text, /🔥/)
  assert.match(replies[0].payload.text, /\.statusemoji 🔥 😂 💯/)
})

test('a hanging view receipt times out without blocking the reaction', async () => {
  let reacted = false
  const result = await handleStatusMessage({
    socket: {
      readMessages: () => new Promise(() => {}),
      sendMessage: async () => { reacted = true }
    },
    message: statusMessage(),
    viewEnabled: true,
    likeEnabled: true,
    timeoutMs: 10,
    logger: { warn: () => {} }
  })
  assert.equal(result.viewed, false)
  assert.equal(result.reacted, true)
  assert.equal(reacted, true)
})
