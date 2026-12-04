'use strict'
// CyberDog Games engine: pure game rules. Every function takes the shared state and returns a reply.
// rng is injectable so tests are deterministic.

const RANKS = [
  ['🐶 Pup', 0], ['🥉 Bronze', 100], ['🥈 Silver', 300], ['🥇 Gold', 700],
  ['💠 Platinum', 1500], ['💎 Diamond', 3000], ['👑 Legend', 6000], ['🤖 CyberDog', 10000]
]
const MIN = 60 * 1000
const COOLDOWNS = { beg: 5 * MIN, work: 10 * MIN, hunt: MIN, mine: MIN, fish: MIN, daily: 24 * 60 * MIN }
const SELL = { wood: 3, fur: 6, leather: 8, bone: 4, meat: 5, stone: 2, coal: 5, iron: 12, gold: 30, diamond: 80, fish: 10 }
const RECIPES = {
  torch: { wood: 2, coal: 1 }, rope: { fur: 3 }, sword: { iron: 3, wood: 2 }, shield: { wood: 3, iron: 2 },
  boat: { wood: 5, iron: 2, leather: 2 }, 'golden sword': { gold: 3, diamond: 2 }, potion: { meat: 2, bone: 1 }, armor: { leather: 4, iron: 3 }
}
const TOOLS = new Set(['torch', 'rope', 'sword', 'shield', 'boat', 'golden sword', 'armor'])
const MISSIONS = {
  cave: { need: ['torch'], enemy: 'Shadow Bat', power: 30, coins: 100, points: 50 },
  forest: { need: ['sword'], enemy: 'Shadow Wolf', power: 45, coins: 150, points: 80 },
  river: { need: ['boat'], enemy: 'Shadow Serpent', power: 60, coins: 200, points: 100 },
  dungeon: { need: ['golden sword', 'shield'], enemy: 'Dungeon Boss', power: 85, coins: 500, points: 250 }
}
const SHOP = { potion: 50, shield: 100, life: 150 }
const MAX_LIVES = 5

const rankFor = (points) => {
  let index = 0
  RANKS.forEach(([, min], i) => { if (points >= min) index = i })
  const next = RANKS[index + 1]
  return { name: RANKS[index][0], next: next ? next[0] : null, toNext: next ? next[1] - points : 0 }
}

function newPlayer() {
  return { coins: 100, points: 0, lives: 3, xp: 0, level: 1, bag: {}, cd: {}, wins: 0 }
}

function addXp(p, amount) {
  p.xp += amount
  while (p.xp >= p.level * 100) { p.xp -= p.level * 100; p.level += 1 }
}

function reward(p, coins, points) {
  p.coins += coins
  p.points += points
  addXp(p, points + Math.ceil(coins / 10))
}

function cooldownLeft(p, key, now) {
  const left = (p.cd[key] || 0) + COOLDOWNS[key] - now
  return left > 0 ? left : 0
}

const fmtTime = (ms) => {
  const s = Math.ceil(ms / 1000)
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.ceil((s % 3600) / 60)}m`
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`
}

const has = (p, item, n = 1) => (p.bag[item] || 0) >= n
const give = (p, item, n = 1) => { p.bag[item] = (p.bag[item] || 0) + n }
const take = (p, item, n = 1) => { p.bag[item] -= n; if (p.bag[item] <= 0) delete p.bag[item] }

function pick(rng, list) { return list[Math.floor(rng() * list.length)] }
function between(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)) }

function bagText(p) {
  const items = Object.entries(p.bag)
  if (!items.length) return '🎒 Your bag is empty. Try .hunt or .mine'
  const tools = items.filter(([k]) => TOOLS.has(k)).map(([k, v]) => `🛠️ ${k} x${v}`)
  const mats = items.filter(([k]) => !TOOLS.has(k)).map(([k, v]) => `▫️ ${k} x${v}`)
  return `🎒 *BAG*\n${mats.join('\n') || '▫️ no materials'}\n\n*Tools & items*\n${tools.join('\n') || '▫️ none'}`
}

// Fight power: base by level, weapons/armor help.
function fightPower(p, rng) {
  let power = 20 + p.level * 5 + between(rng, 0, 40)
  if (has(p, 'golden sword')) power *= 2
  else if (has(p, 'sword')) power += 15
  return power
}
function damageTaken(p) {
  let block = 0
  if (has(p, 'shield')) block += 0.5
  if (has(p, 'armor')) block += 0.3
  return block
}

function loseLife(p, rng) {
  // Shield/armor give a chance to block the hit.
  if (rng() < damageTaken(p)) return false
  p.lives = Math.max(0, p.lives - 1)
  return true
}

const dead = (p, prefix) => p.lives <= 0 ? `💀 You have 0 lives. Use ${prefix}revive (100 coins) to play again.` : ''

/** Runs an RPG command. Returns reply text, or null when the command is not an RPG command. */
function rpg(state, { cmd, args, user, mention, now = Date.now(), rng = Math.random, prefix = '.', chat }) {
  state.players = state.players || {}
  state.raids = state.raids || {}
  const P = state.players
  const p = P[user]
  const arg = args.join(' ').toLowerCase().trim()

  if (cmd === 'start') {
    if (p) return `You already started! Check ${prefix}profile`
    P[user] = newPlayer()
    return `🎮 *Welcome to CyberDog Games!*\n\n💰 100 coins\n❤️ 3 lives\n🎒 empty bag\n\nTry ${prefix}daily, ${prefix}hunt, ${prefix}mine or ${prefix}play`
  }
  if (cmd === 'leaderboard' || cmd === 'lb') {
    const top = Object.entries(P).sort((a, b) => b[1].points - a[1].points).slice(0, 10)
    if (!top.length) return `No players yet. Be the first: ${prefix}start`
    return `🏆 *LEADERBOARD*\n\n${top.map(([id, x], i) => `${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} @${id.split('@')[0]} — ${x.points} pts ${rankFor(x.points).name}`).join('\n')}`
  }
  const known = ['profile', 'daily', 'rank', 'gamble', 'fish', 'beg', 'work', 'hunt', 'mine', 'bag', 'sell', 'craft', 'use',
    'mission', 'attack', 'duel', 'heal', 'revive', 'raid', 'joinraid', 'raidstart', 'raidstatus', 'hit', 'shop', 'buy']
  if (!known.includes(cmd)) return null
  if (!p) return `You have not started yet. Send ${prefix}start first.`

  const needsLife = ['gamble', 'fish', 'hunt', 'mine', 'mission', 'attack', 'duel', 'joinraid', 'hit', 'work', 'beg']
  if (needsLife.includes(cmd) && p.lives <= 0) return dead(p, prefix)

  const cooled = (key) => {
    const left = cooldownLeft(p, key, now)
    if (left) return `⏳ Wait ${fmtTime(left)} before ${prefix}${key} again.`
    p.cd[key] = now
    return ''
  }

  switch (cmd) {
    case 'profile': {
      const r = rankFor(p.points)
      return `👤 *PROFILE*\n\n🏅 Rank: ${r.name}\n⭐ Points: ${p.points}\n💰 Coins: ${p.coins}\n❤️ Lives: ${p.lives}\n📈 Level ${p.level} (${p.xp}/${p.level * 100} XP)\n🏆 Wins: ${p.wins}\n🎒 Items: ${Object.values(p.bag).reduce((a, b) => a + b, 0)}`
    }
    case 'rank': {
      const r = rankFor(p.points)
      return `🏅 Your rank: *${r.name}* (${p.points} pts)\n${r.next ? `➡️ ${r.toNext} points to ${r.next}` : '🔥 Max rank reached!'}`
    }
    case 'daily': {
      const w = cooled('daily'); if (w) return w
      reward(p, 50, 10)
      return '🎁 Daily reward claimed: +50 coins, +10 points. Come back in 24h!'
    }
    case 'bag': return bagText(p)
    case 'gamble': {
      const bet = Math.floor(Number(args[0]))
      if (!bet || bet < 1) return `Usage: ${prefix}gamble 100`
      if (bet > p.coins) return `❌ You only have ${p.coins} coins.`
      if (rng() < 0.5) { p.coins += bet; return `🎲 You WON! +${bet} coins 🤑` }
      p.coins -= bet
      return `🎲 You lost ${bet} coins 😢`
    }
    case 'beg': {
      const w = cooled('beg'); if (w) return w
      const c = between(rng, 5, 20); p.coins += c
      return `🙏 A villager gave you ${c} coins.`
    }
    case 'work': {
      const w = cooled('work'); if (w) return w
      const job = pick(rng, ['chopped wood', 'fixed a fence', 'delivered packages', 'hacked a firewall'])
      reward(p, 30, 5)
      return `💼 You ${job}. +30 coins, +5 points.`
    }
    case 'fish': {
      const w = cooled('fish'); if (w) return w
      if (rng() < 0.2) { const hit = loseLife(p, rng); return hit ? `☠️ Poisonous fish! -1 life (❤️ ${p.lives})` : '🛡️ A poisonous fish bit you, but your gear blocked it!' }
      const n = between(rng, 1, 3); give(p, 'fish', n); reward(p, n * 5, 3)
      return `🎣 You caught ${n} fish! +${n * 5} coins, +3 points. Sell more with ${prefix}sell fish`
    }
    case 'hunt': case 'mine': {
      const w = cooled(cmd); if (w) return w
      const pool = cmd === 'hunt'
        ? [['wood', 40], ['fur', 25], ['leather', 20], ['bone', 20], ['meat', 30]]
        : [['stone', 45], ['coal', 30], ['iron', 22], ['gold', 8], ['diamond', 3]]
      const got = []
      for (const [item, chance] of pool) if (rng() * 100 < chance) { const n = between(rng, 1, 2); give(p, item, n); got.push(`${item} x${n}`) }
      if (!got.length) { give(p, pool[0][0]); got.push(`${pool[0][0]} x1`) }
      addXp(p, 5)
      return `${cmd === 'hunt' ? '🏹 Hunt' : '⛏️ Mining'} done! You got: ${got.join(', ')}`
    }
    case 'sell': {
      const [item, qty] = [args[0]?.toLowerCase(), args[1]]
      if (!item || !SELL[item]) return `Usage: ${prefix}sell meat\nPrices: ${Object.entries(SELL).map(([k, v]) => `${k} ${v}`).join(', ')}`
      if (!has(p, item)) return `❌ You have no ${item}.`
      const n = qty === 'all' || !qty ? p.bag[item] : Math.min(p.bag[item], Math.max(1, Math.floor(Number(qty)) || 1))
      take(p, item, n); p.coins += n * SELL[item]
      return `💰 Sold ${n} ${item} for ${n * SELL[item]} coins.`
    }
    case 'craft': {
      const recipe = RECIPES[arg]
      if (!recipe) return `🛠️ *CRAFT*\n${Object.entries(RECIPES).map(([k, r]) => `${prefix}craft ${k} — ${Object.entries(r).map(([m, n]) => `${n} ${m}`).join(' + ')}`).join('\n')}`
      const missing = Object.entries(recipe).filter(([m, n]) => !has(p, m, n))
      if (missing.length) return `❌ Missing: ${missing.map(([m, n]) => `${n - (p.bag[m] || 0)} ${m}`).join(', ')}`
      for (const [m, n] of Object.entries(recipe)) take(p, m, n)
      give(p, arg); addXp(p, 10)
      return `✅ Crafted *${arg}*!${arg === 'potion' ? ` Use it with ${prefix}use potion` : ''}`
    }
    case 'use': case 'heal': {
      if (p.lives >= MAX_LIVES) return `❤️ You already have max lives (${MAX_LIVES}).`
      if (has(p, 'potion')) { take(p, 'potion'); p.lives += 1; return `🧪 Potion used. ❤️ Lives: ${p.lives}` }
      if (cmd === 'use') return `❌ You have no potion. Craft one: ${prefix}craft potion`
      if (p.coins < 50) return '❌ Healing costs 50 coins.'
      p.coins -= 50; p.lives += 1
      return `💊 Healed for 50 coins. ❤️ Lives: ${p.lives}`
    }
    case 'revive': {
      if (p.lives > 0) return '❤️ You are still alive!'
      if (p.coins < 100) return '❌ Reviving costs 100 coins.'
      p.coins -= 100; p.lives = 1
      return '✨ Revived with 1 life!'
    }
    case 'mission': {
      if (!arg || arg === 'list') return `🎯 *MISSIONS*\n${Object.entries(MISSIONS).map(([k, m]) => `${prefix}mission ${k} — needs ${m.need.join(' + ')} • ${m.enemy} • +${m.coins} coins, +${m.points} pts`).join('\n')}`
      const m = MISSIONS[arg]
      if (!m) return `Unknown mission. See ${prefix}mission list`
      const lacking = m.need.filter((t) => !has(p, t))
      if (lacking.length) return `❌ You need: ${lacking.join(', ')}. See ${prefix}craft`
      if (fightPower(p, rng) >= m.power + between(rng, 0, 30)) {
        reward(p, m.coins, m.points); p.wins += 1
        return `⚔️ You defeated the *${m.enemy}*! +${m.coins} coins, +${m.points} points 🎉`
      }
      const hit = loseLife(p, rng)
      return `💥 The ${m.enemy} beat you${hit ? `. -1 life (❤️ ${p.lives})` : ', but your gear saved your life'}.`
    }
    case 'attack': case 'duel': {
      if (!mention) return `Usage: ${prefix}${cmd} @user`
      if (mention === user) return '🤨 You cannot fight yourself.'
      const o = P[mention]
      if (!o) return `That player has not started. They need ${prefix}start`
      if (o.lives <= 0) return 'That player is already knocked out 💀'
      const lock = state.arena?.[chat] || 0
      if (cmd === 'attack' && now < lock) return `🔒 The arena is busy. Wait ${fmtTime(lock - now)}.`
      if (cmd === 'attack') state.arena = { ...(state.arena || {}), [chat]: now + 10000 }
      const youWin = fightPower(p, rng) >= fightPower(o, rng)
      const [w, l] = youWin ? [p, o] : [o, p]
      const winnerId = youWin ? user : mention
      w.wins += 1
      if (cmd === 'duel') { w.points += 20; return `🤺 Friendly duel won by @${winnerId.split('@')[0]}! +20 points.` }
      const stolen = Math.floor(l.coins * 0.1)
      l.coins -= stolen; w.coins += stolen; w.points += 15
      loseLife(l, rng)
      return `⚔️ *ARENA*: @${winnerId.split('@')[0]} wins and steals ${stolen} coins!`
    }
    case 'raid': {
      const r = state.raids[chat]
      if (r) return `🏰 A raid is already open. ${prefix}joinraid to join.`
      state.raids[chat] = { leader: user, members: [user], hp: 1000, started: false }
      return `🏰 *RAID OPENED!* Boss: Cyber Titan (1000 HP)\nNeed 3+ players. Join with ${prefix}joinraid. Leader starts with ${prefix}raidstart`
    }
    case 'joinraid': {
      const r = state.raids[chat]
      if (!r) return `No open raid. Start one with ${prefix}raid`
      if (r.started) return 'The raid already started.'
      if (r.members.includes(user)) return 'You are already in the raid.'
      r.members.push(user)
      return `✅ Joined the raid! Players: ${r.members.length}`
    }
    case 'raidstart': {
      const r = state.raids[chat]
      if (!r) return `No open raid. Start one with ${prefix}raid`
      if (r.leader !== user) return 'Only the raid leader can start it.'
      if (r.members.length < 3) return `Need 3+ players (now ${r.members.length}).`
      r.started = true
      return `🔥 RAID STARTED! Everyone hit the boss with ${prefix}hit`
    }
    case 'hit': {
      const r = state.raids[chat]
      if (!r?.started) return 'No raid in progress.'
      if (!r.members.includes(user)) return 'You did not join this raid.'
      const dmg = fightPower(p, rng)
      r.hp -= dmg
      if (r.hp > 0) return `💥 You hit for ${dmg}! Boss HP: ${r.hp}/1000`
      for (const id of r.members) if (P[id]) { reward(P[id], 300, 150); P[id].wins += 1 }
      delete state.raids[chat]
      return `🏆 *BOSS DEFEATED!* Every raider gets +300 coins, +150 points!`
    }
    case 'raidstatus': {
      const r = state.raids[chat]
      if (!r) return 'No raid right now.'
      return `🏰 Boss HP: ${r.hp}/1000\nStatus: ${r.started ? 'fighting' : 'waiting'}\nRaiders: ${r.members.map((id) => `@${id.split('@')[0]}`).join(', ')}`
    }
    case 'shop': return `🛒 *SHOP*\n${Object.entries(SHOP).map(([k, v]) => `${prefix}buy ${k} — ${v} coins`).join('\n')}\n\n💰 You have ${p.coins} coins`
    case 'buy': {
      const price = SHOP[arg]
      if (!price) return `Usage: ${prefix}buy potion | shield | life`
      if (p.coins < price) return `❌ ${arg} costs ${price} coins. You have ${p.coins}.`
      if (arg === 'life' && p.lives >= MAX_LIVES) return `❤️ Max lives is ${MAX_LIVES}.`
      p.coins -= price
      if (arg === 'life') p.lives += 1; else give(p, arg)
      return `✅ Bought ${arg} for ${price} coins.`
    }
  }
  return null
}

module.exports = { rpg, rankFor, newPlayer, RECIPES, MISSIONS, SHOP, SELL, COOLDOWNS, MAX_LIVES, pick, between, reward }
