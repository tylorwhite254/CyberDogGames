'use strict'
// Classic chat games for CyberDog Games. Sessions live per chat in state.sessions.
const { pick, between, reward } = require('./cyberdog-engine')

const TRIVIA = [
  ['What planet is known as the Red Planet?', ['Venus', 'Mars', 'Jupiter'], 1],
  ['How many legs does a spider have?', ['6', '8', '10'], 1],
  ['Which is the largest ocean?', ['Atlantic', 'Indian', 'Pacific'], 2],
  ['Who painted the Mona Lisa?', ['Da Vinci', 'Picasso', 'Van Gogh'], 0],
  ['What gas do plants absorb?', ['Oxygen', 'Carbon dioxide', 'Nitrogen'], 1],
  ['How many continents are there?', ['5', '6', '7'], 2],
  ['Fastest land animal?', ['Cheetah', 'Lion', 'Horse'], 0],
  ['What is H2O?', ['Salt', 'Water', 'Hydrogen'], 1],
  ['Which country has the most people?', ['India', 'USA', 'Brazil'], 0],
  ['What is the capital of Kenya?', ['Mombasa', 'Nairobi', 'Kisumu'], 1],
  ['How many minutes in a full day?', ['1440', '1200', '1000'], 0],
  ['Which instrument has 88 keys?', ['Guitar', 'Violin', 'Piano'], 2]
]
const WORDS = ['cyber', 'puppy', 'galaxy', 'python', 'whatsapp', 'diamond', 'warrior', 'dragon', 'jungle', 'rocket', 'castle', 'phantom', 'banana', 'keyboard', 'thunder']
const RIDDLES = [
  ['What has keys but cannot open locks?', 'piano'], ['What gets wetter the more it dries?', 'towel'],
  ['What has hands but cannot clap?', 'clock'], ['What can you catch but not throw?', 'cold'],
  ['What has an eye but cannot see?', 'needle'], ['What goes up but never comes down?', 'age'],
  ['What has a neck but no head?', 'bottle'], ['What belongs to you but others use it more?', 'name']
]
const EMOJI = [['🦁👑', 'lion king'], ['🕷️🧑', 'spiderman'], ['❄️👸', 'frozen'], ['🚢🧊💔', 'titanic'], ['🦇🧑', 'batman'], ['🐠🔍', 'finding nemo'], ['🧙‍♂️💍', 'lord of the rings'], ['🦖🏝️', 'jurassic park']]
const WYR = ['Would you rather fly or be invisible?', 'Would you rather have no phone or no friends for a month?', 'Would you rather explore space or the deep ocean?', 'Would you rather be rich and lonely or poor and loved?', 'Would you rather never sleep or never eat?']
const TRUTHS = ['What is your biggest fear?', 'Who was your first crush?', 'What is the last lie you told?', 'What is your most embarrassing moment?', 'What secret have you never told anyone here?']
const DARES = ['Send a voice note singing for 10 seconds.', 'Change your profile picture to a potato for 1 hour.', 'Type with your elbows for your next message.', 'Send the 5th photo in your gallery.', 'Say something nice about everyone in this chat.']
const EIGHTBALL = ['Yes ✅', 'No ❌', 'Maybe 🤔', 'Definitely 💯', 'Ask again later ⏳', 'Very unlikely 😬', 'Signs point to yes 🔮']
const HANGMAN = ['😀', '😐', '😟', '😨', '😰', '😱', '💀']

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const winnerOf = (b) => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(Boolean) ? 'draw' : null }
const board = (b) => [0, 3, 6].map((i) => b.slice(i, i + 3).map((v, j) => v || ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'][i + j]).join('')).join('\n')
const scramble = (w, rng) => { let s; do { s = w.split('').sort(() => rng() - 0.5).join('') } while (s === w && w.length > 1); return s }
const tag = (id) => `@${String(id).split('@')[0]}`

function win(state, user, coins, points) {
  const p = state.players?.[user]
  if (!p) return '\n_(Send .start to save coins and points!)_'
  reward(p, coins, points); p.wins += 1
  return `\n🎁 +${coins} coins, +${points} points`
}

/** Returns { text, buttons? } or null when the command is not a classic game. */
function classic(state, { cmd, args, user, mention, chat, rng = Math.random, prefix = '.' }) {
  state.sessions = state.sessions || {}
  const S = state.sessions
  const s = S[chat]
  const arg = args.join(' ').toLowerCase().trim()
  const ask = (type, answer, text, extra = {}) => { S[chat] = { type, answer, tries: 0, ...extra }; return { text } }

  switch (cmd) {
    case 'trivia': {
      const [q, opts, i] = pick(rng, TRIVIA)
      S[chat] = { type: 'trivia', answer: 'abc'[i] }
      return { text: `🧠 *TRIVIA*\n\n${q}\n\nA) ${opts[0]}\nB) ${opts[1]}\nC) ${opts[2]}\n\nAnswer with ${prefix}ans A`, buttons: ['A', 'B', 'C'].map((l) => ({ id: `${prefix}ans ${l}`, text: `${l}) ${opts['ABC'.indexOf(l)]}`.slice(0, 20) })) }
    }
    case 'math': {
      const a = between(rng, 2, 50), b = between(rng, 2, 50), op = pick(rng, ['+', '-', '×'])
      const answer = op === '+' ? a + b : op === '-' ? a - b : a * b
      return ask('math', String(answer), `🧮 *MATH*\n\nWhat is ${a} ${op} ${b}?\nAnswer with ${prefix}ans <number>`)
    }
    case 'scramble': {
      const w = pick(rng, WORDS)
      return ask('scramble', w, `🔤 *WORD SCRAMBLE*\n\nUnscramble: *${scramble(w, rng).toUpperCase()}*\nAnswer with ${prefix}ans <word>`)
    }
    case 'riddle': {
      const [q, a] = pick(rng, RIDDLES)
      return ask('riddle', a, `🧩 *RIDDLE*\n\n${q}\nAnswer with ${prefix}ans <word> or ${prefix}giveup`)
    }
    case 'emoji': {
      const [e, a] = pick(rng, EMOJI)
      return ask('emoji', a, `🎬 *EMOJI MOVIE QUIZ*\n\n${e}\nGuess the movie: ${prefix}ans <movie>`)
    }
    case 'guessnum': {
      return ask('guessnum', String(between(rng, 1, 100)), `🔢 *GUESS THE NUMBER*\n\nI picked a number from 1 to 100. You have 7 tries!\nGuess with ${prefix}num 50`)
    }
    case 'num': {
      if (s?.type !== 'guessnum') return { text: `No number game running. Start one with ${prefix}guessnum` }
      const g = Number(args[0]); if (!Number.isInteger(g)) return { text: `Usage: ${prefix}num 50` }
      s.tries += 1
      if (String(g) === s.answer) { delete S[chat]; return { text: `🎉 ${tag(user)} got it! The number was ${g} (${s.tries} tries).${win(state, user, 40, 20)}`, mentions: [user] } }
      if (s.tries >= 7) { delete S[chat]; return { text: `💀 Out of tries! It was ${s.answer}.` } }
      return { text: `${g < Number(s.answer) ? '⬆️ Higher' : '⬇️ Lower'}! (${7 - s.tries} tries left)` }
    }
    case 'ans': {
      if (!s || !['trivia', 'math', 'scramble', 'riddle', 'emoji'].includes(s.type)) return { text: `Nothing to answer. Try ${prefix}trivia, ${prefix}math, ${prefix}scramble, ${prefix}riddle or ${prefix}emoji` }
      if (!arg) return { text: `Usage: ${prefix}ans <answer>` }
      if (arg === s.answer) {
        delete S[chat]
        const prize = { trivia: [30, 15], math: [25, 10], scramble: [35, 15], riddle: [40, 20], emoji: [40, 20] }[s.type]
        return { text: `✅ Correct, ${tag(user)}!${win(state, user, ...prize)}`, mentions: [user], buttons: [{ id: `${prefix}${s.type}`, text: '🔁 Play again' }] }
      }
      if (s.type === 'trivia') { delete S[chat]; return { text: `❌ Wrong! The answer was ${s.answer.toUpperCase()}.`, buttons: [{ id: `${prefix}trivia`, text: '🔁 Another' }] } }
      s.tries += 1
      if (s.tries >= 3) { delete S[chat]; return { text: `❌ Out of tries! Answer: *${s.answer}*` } }
      return { text: `❌ Not quite. ${3 - s.tries} tries left.` }
    }
    case 'giveup': {
      if (!s) return { text: 'No game running.' }
      delete S[chat]
      return { text: `🏳️ Game ended.${s.answer ? ` Answer: *${s.answer}*` : ''}` }
    }
    case 'hangman': {
      const w = pick(rng, WORDS)
      S[chat] = { type: 'hangman', answer: w, guessed: [], wrong: 0 }
      return { text: `🪢 *HANGMAN*\n\n${w.replace(/./g, '_ ')}\n\nGuess a letter: ${prefix}guess e` }
    }
    case 'guess': {
      if (s?.type !== 'hangman') return { text: `No hangman running. Start: ${prefix}hangman` }
      const l = (args[0] || '').toLowerCase()
      if (l.length > 1 && l === s.answer) { delete S[chat]; return { text: `🎉 ${tag(user)} solved it: *${s.answer}*${win(state, user, 50, 25)}`, mentions: [user] } }
      if (!/^[a-z]$/.test(l)) return { text: `Usage: ${prefix}guess a` }
      if (s.guessed.includes(l)) return { text: `Already guessed "${l}".` }
      s.guessed.push(l)
      if (!s.answer.includes(l)) s.wrong += 1
      const shown = s.answer.split('').map((c) => (s.guessed.includes(c) ? c : '_')).join(' ')
      if (!shown.includes('_')) { delete S[chat]; return { text: `🎉 ${tag(user)} solved it: *${s.answer}*${win(state, user, 50, 25)}`, mentions: [user] } }
      if (s.wrong >= 6) { delete S[chat]; return { text: `${HANGMAN[6]} Game over! The word was *${s.answer}*` } }
      return { text: `${HANGMAN[s.wrong]} ${shown}\nWrong: ${s.wrong}/6 • Guessed: ${s.guessed.join(', ')}` }
    }
    case 'ttt': {
      const n = Number(args[0])
      if (!s || s.type !== 'ttt' || (!n && !s)) {
        if (n) return { text: `No game running. Start with ${prefix}ttt or ${prefix}ttt @friend` }
        const vs = mention && mention !== user ? mention : 'bot'
        S[chat] = { type: 'ttt', b: Array(9).fill(''), x: user, o: vs, turn: user }
        return { text: `❌⭕ *TIC-TAC-TOE*\n${tag(user)} ❌ vs ${vs === 'bot' ? '🤖 CyberDog' : tag(vs)} ⭕\n\n${board(S[chat].b)}\n\nPlay with ${prefix}ttt 1-9`, mentions: [user, vs].filter((x) => x !== 'bot') }
      }
      if (!n) return { text: `A game is running.\n\n${board(s.b)}\n\nMove with ${prefix}ttt 1-9 or end with ${prefix}giveup` }
      if (user !== s.turn) return { text: 'Not your turn!' }
      if (n < 1 || n > 9 || s.b[n - 1]) return { text: 'Pick an empty square 1-9.' }
      s.b[n - 1] = user === s.x ? '❌' : '⭕'
      let w = winnerOf(s.b)
      if (!w && s.o === 'bot') {
        const free = s.b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0)
        const tryMark = (m) => free.find((i) => { const t = [...s.b]; t[i] = m; return winnerOf(t) === m })
        const move = tryMark('⭕') ?? tryMark('❌') ?? (free.includes(4) ? 4 : pick(rng, free))
        s.b[move] = '⭕'; w = winnerOf(s.b)
      } else if (!w) s.turn = user === s.x ? s.o : s.x
      if (w) {
        delete S[chat]
        if (w === 'draw') return { text: `${board(s.b)}\n\n🤝 Draw!` }
        const wid = w === '❌' ? s.x : s.o
        if (wid === 'bot') return { text: `${board(s.b)}\n\n🤖 CyberDog wins!`, buttons: [{ id: `${prefix}ttt`, text: '🔁 Rematch' }] }
        return { text: `${board(s.b)}\n\n🏆 ${tag(wid)} wins!${win(state, wid, 40, 20)}`, mentions: [wid] }
      }
      return { text: `${board(s.b)}\n\n${s.o === 'bot' ? 'Your move' : `${tag(s.turn)}'s turn`}: ${prefix}ttt 1-9`, mentions: s.o === 'bot' ? [] : [s.turn] }
    }
    case 'rps': {
      const moves = ['rock', 'paper', 'scissors']
      if (!moves.includes(arg)) return { text: `✊✋✌️ *ROCK PAPER SCISSORS*\nPick one!`, buttons: moves.map((m) => ({ id: `${prefix}rps ${m}`, text: m })) }
      const bot = pick(rng, moves)
      const res = arg === bot ? 'draw' : (moves.indexOf(arg) - moves.indexOf(bot) + 3) % 3 === 1 ? 'win' : 'lose'
      return { text: `You: ${arg} • CyberDog: ${bot}\n${res === 'win' ? `🎉 You win!${win(state, user, 15, 5)}` : res === 'draw' ? '🤝 Draw!' : '😈 CyberDog wins!'}`, buttons: [{ id: `${prefix}rps`, text: '🔁 Again' }] }
    }
    case 'slots': case 'flip': {
      const p = state.players?.[user]
      const bet = Math.floor(Number(cmd === 'flip' ? args[1] : args[0])) || 0
      if (bet && (!p || p.coins < bet)) return { text: `❌ Not enough coins${p ? ` (you have ${p.coins})` : `. Send ${prefix}start`}.` }
      if (cmd === 'flip') {
        const side = rng() < 0.5 ? 'heads' : 'tails'
        const call = (args[0] || '').toLowerCase()
        if (!['heads', 'tails'].includes(call)) return { text: `🪙 It landed on *${side}*!\nBet with ${prefix}flip heads 50` }
        if (bet) p.coins += call === side ? bet : -bet
        return { text: `🪙 *${side.toUpperCase()}*! ${call === side ? `You win${bet ? ` ${bet} coins` : ''} 🎉` : `You lose${bet ? ` ${bet} coins` : ''} 😢`}` }
      }
      const icons = ['🍒', '🍋', '🔔', '💎', '7️⃣']
      const r = [pick(rng, icons), pick(rng, icons), pick(rng, icons)]
      const mult = r[0] === r[1] && r[1] === r[2] ? (r[0] === '💎' ? 10 : 5) : (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) ? 2 : 0
      if (bet) p.coins += mult ? bet * (mult - 1) : -bet
      return { text: `🎰 | ${r.join(' | ')} |\n${mult ? `🎉 x${mult}${bet ? ` → +${bet * (mult - 1)} coins` : ''}` : `😢 No match${bet ? ` → -${bet} coins` : ''}`}${bet ? '' : `\nBet with ${prefix}slots 50`}`, buttons: [{ id: `${prefix}slots${bet ? ` ${bet}` : ''}`, text: '🎰 Spin again' }] }
    }
    case 'dice': return { text: `🎲 You rolled *${between(rng, 1, 6)}* • CyberDog rolled *${between(rng, 1, 6)}*`, buttons: [{ id: `${prefix}dice`, text: '🎲 Roll again' }] }
    case '8ball': return { text: arg ? `🎱 ${pick(rng, EIGHTBALL)}` : `Ask a question: ${prefix}8ball will I win?` }
    case 'wyr': return { text: `🤔 ${pick(rng, WYR)}`, buttons: [{ id: `${prefix}wyr`, text: '🔁 Another' }] }
    case 'truth': return { text: `🗣️ *TRUTH*: ${pick(rng, TRUTHS)}`, buttons: [{ id: `${prefix}truth`, text: '🗣️ Truth' }, { id: `${prefix}dare`, text: '🔥 Dare' }] }
    case 'dare': return { text: `🔥 *DARE*: ${pick(rng, DARES)}`, buttons: [{ id: `${prefix}truth`, text: '🗣️ Truth' }, { id: `${prefix}dare`, text: '🔥 Dare' }] }
  }
  return null
}

module.exports = { classic, winnerOf }
