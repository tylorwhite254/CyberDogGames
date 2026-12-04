const test = require('node:test')
const assert = require('node:assert')
const { rpg, rankFor } = require('../src/lib/cyberdog-engine')
const { classic, winnerOf } = require('../src/lib/cyberdog-classic')

const run = (state, cmd, args = [], extra = {}) => rpg(state, { cmd, args, user: 'u1@s.whatsapp.net', chat: 'g', rng: () => 0.1, now: 1e12, ...extra })

test('start gives 100 coins and 3 lives', () => {
  const s = {}; run(s, 'start')
  assert.equal(s.players['u1@s.whatsapp.net'].coins, 100)
  assert.equal(s.players['u1@s.whatsapp.net'].lives, 3)
})
test('daily gives +50 coins +10 points once per 24h', () => {
  const s = {}; run(s, 'start'); run(s, 'daily')
  const p = s.players['u1@s.whatsapp.net']
  assert.equal(p.coins, 150); assert.equal(p.points, 10)
  assert.match(run(s, 'daily', [], { now: 1e12 + 1000 }), /Wait/)
})
test('craft torch uses 2 wood + 1 coal', () => {
  const s = {}; run(s, 'start'); s.players['u1@s.whatsapp.net'].bag = { wood: 2, coal: 1 }
  run(s, 'craft', ['torch'])
  assert.deepEqual(s.players['u1@s.whatsapp.net'].bag, { torch: 1 })
})
test('cave mission needs a torch', () => {
  const s = {}; run(s, 'start')
  assert.match(run(s, 'mission', ['cave']), /need: torch/)
})
test('raid needs 3 players', () => {
  const s = {}; run(s, 'start'); run(s, 'raid')
  assert.match(run(s, 'raidstart'), /Need 3\+/)
})
test('buy life costs 150', () => {
  const s = {}; run(s, 'start'); s.players['u1@s.whatsapp.net'].coins = 150
  run(s, 'buy', ['life'])
  assert.equal(s.players['u1@s.whatsapp.net'].lives, 4)
  assert.equal(s.players['u1@s.whatsapp.net'].coins, 0)
})
test('ranks by points', () => {
  assert.equal(rankFor(0).name, '🐶 Pup'); assert.equal(rankFor(350).name, '🥈 Silver')
})
test('tic-tac-toe winner detection', () => {
  assert.equal(winnerOf(['❌', '❌', '❌', '', '', '', '', '', '']), '❌')
})
test('correct math answer rewards a started player', () => {
  const s = {}; run(s, 'start')
  classic(s, { cmd: 'math', args: [], user: 'u1@s.whatsapp.net', chat: 'g', rng: () => 0 })
  const answer = s.sessions.g.answer
  const r = classic(s, { cmd: 'ans', args: [answer], user: 'u1@s.whatsapp.net', chat: 'g' })
  assert.match(r.text, /Correct/)
  assert.equal(s.players['u1@s.whatsapp.net'].points, 10)
})
