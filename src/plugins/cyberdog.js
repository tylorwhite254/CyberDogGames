'use strict'
// CyberDog Games: every game command lives here. Rules are in src/lib/cyberdog-*.js.
const fs = require('node:fs')
const path = require('node:path')
const { dataPath, readJsonSafe, writeJsonAtomic } = require('../lib/storage')
const { sendButtons, unwrap } = require('../lib/buttons')
const { rpg } = require('../lib/cyberdog-engine')
const { classic } = require('../lib/cyberdog-classic')

const STATE_FILE = dataPath('cyberdog_games.json')
let state = null
const load = () => (state = state || readJsonSafe(STATE_FILE, {}))
const save = () => writeJsonAtomic(STATE_FILE, state)

const RPG = ['start', 'profile', 'leaderboard', 'lb', 'daily', 'rank', 'gamble', 'fish', 'beg', 'work', 'hunt', 'mine', 'bag', 'sell',
  'craft', 'use', 'mission', 'attack', 'duel', 'heal', 'revive', 'raid', 'joinraid', 'raidstart', 'raidstatus', 'hit', 'shop', 'buy']
const CLASSIC = ['trivia', 'math', 'scramble', 'riddle', 'emoji', 'guessnum', 'num', 'ans', 'giveup', 'hangman', 'guess', 'ttt',
  'rps', 'slots', 'flip', 'dice', '8ball', 'wyr', 'truth', 'dare']

function menuImage() {
  const custom = dataPath('menu-custom.jpeg')
  const file = fs.existsSync(custom) ? custom : path.join(__dirname, '..', '..', 'assets', 'menu-local.jpeg')
  try { return fs.readFileSync(file) } catch { return undefined }
}

function howto(p) {
  return `📖 *HOW TO PLAY CYBERDOG GAMES*

1️⃣ Send *${p}start* to get 100 coins and 3 lives.
2️⃣ Earn coins: ${p}daily, ${p}work, ${p}beg, ${p}fish
3️⃣ Gather: ${p}hunt and ${p}mine, check ${p}bag, ${p}sell meat
4️⃣ Craft tools: ${p}craft torch / sword / boat ...
5️⃣ Missions: ${p}mission list — win big coins + points
6️⃣ PvP: ${p}attack @user (steal 10%) or ${p}duel @user
7️⃣ Team up: ${p}raid → ${p}joinraid → ${p}raidstart → ${p}hit
8️⃣ Lost all lives? ${p}heal, ${p}buy life or ${p}revive

🕹️ *Mini games* (wins give coins + points)
${p}trivia → ${p}ans A
${p}math / ${p}scramble / ${p}riddle / ${p}emoji → ${p}ans <answer>
${p}hangman → ${p}guess e
${p}guessnum → ${p}num 50
${p}ttt or ${p}ttt @friend → ${p}ttt 5
${p}rps, ${p}slots 50, ${p}flip heads 50, ${p}dice
🎉 Party: ${p}truth, ${p}dare, ${p}wyr, ${p}8ball
${p}giveup ends a running game.

🏅 Points decide your rank on ${p}lb. Coins stay private in ${p}profile.`
}

async function sendHub(socket, jid, p, quoted) {
  const text = `🐾 *CYBERDOG GAMES*\n\nPick a game below or type a command.\n\n⚔️ ${p}start • ${p}profile • ${p}lb\n🧠 ${p}trivia • ${p}hangman • ${p}ttt\n🎰 ${p}slots • ${p}rps • ${p}riddle\n\n${p}howto for full instructions`
  await sendButtons(socket, jid, {
    text,
    footer: 'CyberDog Games',
    image: menuImage(),
    list: {
      title: '🎮 Choose a game', sectionTitle: 'Games', rows: [
        { id: `${p}start`, title: '⚔️ Start adventure', description: 'Coins, lives, ranks' },
        { id: `${p}mission list`, title: '🎯 Missions', description: 'Fight monsters for loot' },
        { id: `${p}trivia`, title: '🧠 Trivia', description: 'Answer A, B or C' },
        { id: `${p}hangman`, title: '🪢 Hangman', description: 'Guess the word' },
        { id: `${p}ttt`, title: '❌⭕ Tic-Tac-Toe', description: 'Beat the bot or a friend' },
        { id: `${p}scramble`, title: '🔤 Word Scramble', description: 'Unscramble the word' },
        { id: `${p}riddle`, title: '🧩 Riddle', description: 'Think hard' },
        { id: `${p}emoji`, title: '🎬 Emoji Quiz', description: 'Guess the movie' },
        { id: `${p}guessnum`, title: '🔢 Guess the Number', description: '1 to 100 in 7 tries' },
        { id: `${p}math`, title: '🧮 Quick Math', description: 'Fast sums' },
        { id: `${p}rps`, title: '✊ Rock Paper Scissors', description: 'Vs CyberDog' },
        { id: `${p}slots`, title: '🎰 Slots', description: 'Spin to win' },
        { id: `${p}truth`, title: '🗣️ Truth or Dare', description: 'Party game' },
        { id: `${p}wyr`, title: '🤔 Would You Rather', description: 'Party game' }
      ]
    },
    buttons: [
      { id: `${p}profile`, text: '👤 Profile' },
      { id: `${p}lb`, text: '🏆 Leaderboard' },
      { id: `${p}howto`, text: '📖 How to play' }
    ]
  }, { quoted })
}

module.exports = {
  command: ['play', 'games', 'howto', ...RPG, ...CLASSIC],
  category: 'games',
  description: 'CyberDog Games',

  async execute({ socket, message, jid, args, command, prefix = '.' }) {
    const p = prefix
    if (command === 'play' || command === 'games') return sendHub(socket, jid, p, message)
    if (command === 'howto') return socket.sendMessage(jid, { text: howto(p) }, { quoted: message })

    const user = String(message?.key?.fromMe ? (socket.user?.id || jid) : (message?.key?.participant || jid)).replace(/:\d+@/, '@')
    const ctx = unwrap(message?.message)?.extendedTextMessage?.contextInfo
    const mention = ctx?.mentionedJid?.[0] || ctx?.participant || ''
    load()
    const input = { cmd: command, args, user, mention, chat: jid, prefix: p }
    let reply = RPG.includes(command) ? { text: rpg(state, input) } : classic(state, input)
    if (!reply || !reply.text) return
    save()
    // Coins are private: in groups, the profile is sent to the player's DM.
    if (command === 'profile' && jid.endsWith('@g.us')) {
      await socket.sendMessage(user, { text: reply.text }).catch(() => {})
      reply = { text: `📩 ${'@' + user.split('@')[0]}, your profile (with coins) was sent to your DM.\n${rpg(state, { ...input, cmd: 'rank' })}` }
    }
    const mentions = [...new Set([...(reply.mentions || []), ...[...reply.text.matchAll(/@(\d{5,})/g)].map((m) => `${m[1]}@s.whatsapp.net`)])]
    if (reply.buttons?.length) return sendButtons(socket, jid, { text: reply.text, footer: 'CyberDog Games', buttons: reply.buttons.slice(0, 3), mentions }, { quoted: message })
    return socket.sendMessage(jid, { text: reply.text, mentions }, { quoted: message })
  }
}
