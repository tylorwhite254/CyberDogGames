'use strict'

const { allowedStatusEmojiText } = require('../lib/status-reactions')

module.exports = {
  command: ['allowedstatusemoji', 'allowedstatusreactions'],
  description: 'show emoji you can use for automatic status reactions',

  async execute({ socket, jid, prefix, message }) {
    await socket.sendMessage(jid, { text: allowedStatusEmojiText(prefix) }, { quoted: message })
  }
}
