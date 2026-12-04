'use strict'

const { parseStatusEmojis } = require('../lib/status-reactions')

module.exports = {
  command: ['statusemoji', 'setstatusemoji'],
  description: 'choose the emoji(s) used to react to statuses',

  async execute({ socket, jid, args, message, config, prefix }) {
    const sender = message.key.participant || jid
    const senderNumber = sender.split(':')[0].split('@')[0]
    const isOwner = message.key.fromMe || (config.ownerNumber && senderNumber === config.ownerNumber)
    if (!isOwner) {
      await socket.sendMessage(jid, { text: 'Only the bot owner can change the status emoji.' })
      return
    }

    const input = args.join(' ').trim()
    if (!input) {
      await socket.sendMessage(jid, {
        text: `Current status emoji: ${config.getStatusEmojis().join(' ')}\n\nUsage:\n${prefix}statusemoji 🔥\n${prefix}statusemoji 🔥 😂 💯  (picks one at random)\n${prefix}statusemoji reset\n${prefix}allowedstatusemoji  (show choices)\n\nTurn reactions on with ${prefix}autolikestatus on`
      })
      return
    }

    if (input.toLowerCase() === 'reset') {
      config.setStatusEmojis([])
      await socket.sendMessage(jid, { text: `Status emoji reset to ${config.getStatusEmojis().join(' ')}` })
      return
    }

    const emojis = parseStatusEmojis(input)
    if (!emojis.length) {
      await socket.sendMessage(jid, { text: `Please send emoji only, e.g. ${prefix}statusemoji 🔥 💯\nSend ${prefix}allowedstatusemoji to see choices.` })
      return
    }

    config.setStatusEmojis(emojis)
    await socket.sendMessage(jid, {
      text: `✅ Status emoji set to ${emojis.join(' ')}${emojis.length > 1 ? ' (one picked at random each time)' : ''}.\nMake sure ${prefix}autolikestatus is on.`
    })
  }
}
