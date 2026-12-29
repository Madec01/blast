import test from 'node:test'
import assert from 'node:assert/strict'
import { start, act, preview, hint, blocked, swaps } from '../src/engine.js'
import { fall, turn } from '../src/grid.js'
import { matches, blast } from '../src/matches.js'

function board(rows) {
  const cells = rows
    .join('')
    .split('')
    .map((ch, i) =>
      ch === ' '
        ? null
        : {
            wall: ch === '#',
            gem: /\d/.test(ch) ? { id: i + 1, color: +ch } : null,
          },
    )
  return {
    ...start(1),
    cells,
    w: rows[0].length,
    h: rows.length,
    capacity: cells.length,
    uid: cells.length,
  }
}

test('invalid exchange snaps back with zero cost; valid move is atomic', () => {
  const s = start(1),
    prev = structuredClone(s)
  const rejected = act(s, { a: 3, b: 4 })
  assert.equal(rejected.valid, false)
  assert.deepEqual(
    rejected.events.map((e) => e.type),
    ['swap', 'swap'],
  )
  assert.deepEqual(rejected.state, s)
  assert.equal(act(s, { a: 0, b: 7 * 6 }).valid, false)
  const result = act(s, { a: 2, b: 9 })
  assert.equal(result.valid, true)
  assert.equal(result.state.progress, 4)
  assert.equal(result.state.moves, s.moves - 1)
  assert.deepEqual(s, prev)
  assert.equal(act(start(2), { a: 28, b: 29 }).valid, false)
})

test('inverse turns preserve masks, rectangles, fixtures and beam direction', () => {
  for (const level of [2, 4, 10, 13, 14, 16]) {
    const s = start(level)
    const g = s.cells.find((c) => c?.gem && !c.gem.key).gem
    g.special = 'h'
    const prev = structuredClone(s)
    turn(s, 1)
    assert.equal(g.special, 'v')
    assert.equal(s.w, prev.h)
    assert.equal(s.h, prev.w)
    turn(s, -1)
    assert.deepEqual(s, prev)
    for (let i = 0; i < 4; i++) turn(s, -1)
    assert.deepEqual(s, prev)
  }
})

test('gravity stops at walls, voids, anchored ice and blocks; refill uses only top edge', () => {
  const s = board(['0123', '....', '# 01', '....', '....'])
  s.cells[10].ice = true
  s.cells[11] = { block: true, gem: null }
  fall(s, true)
  assert.deepEqual(
    s.cells.slice(4, 8).map((c) => c.gem.id),
    [1, 2, 3, 4],
  )
  assert.ok(s.cells.slice(0, 4).every((c) => c.gem))
  assert.equal(s.cells[10].gem.id, 11)
  assert.ok(s.cells.slice(12).every((c) => !c.gem))
})

test('simultaneous lines and deterministic special generation', () => {
  const s = board(['00001', '11111'])
  const result = blast(s, matches(s))
  assert.equal(result.cleared, 9)
  assert.equal(s.cells[2].gem.special, 'h')
  assert.equal(s.cells[7].gem.special, 'prism')
  for (const rows of [
    ['111', '.1.', '.1.'],
    ['111', '1..', '1..'],
  ]) {
    const t = board(rows)
    blast(t, matches(t))
    assert.equal(t.cells.find((c) => c.gem).gem.special, 'bomb')
  }
})

test('two bombs combine and detonate a remote line cleaner', () => {
  const s = board(['01234', '12340', '23401', '34012', '40123'])
  s.cells[0].gem.special = s.cells[1].gem.special = 'bomb'
  s.cells[18].gem.special = 'v'
  const result = act(s, { a: 0, b: 1 })
  const hit = result.events.find((e) => e.type === 'pop').indices
  assert.ok(hit.includes(23))
  assert.ok(!hit.includes(20))
  assert.equal(result.state.moves, s.moves - 1)
})

test('cascade + auto turn spends one move; auto runs only once', () => {
  const s = start(3)
  s.auto.left = 1
  const result = act(s, { dir: 1 })
  const turns = result.events.filter((e) => e.type === 'turn')
  assert.deepEqual(
    turns.map((e) => e.dir),
    [1, 1],
  )
  assert.ok(result.state.combo >= 2)
  assert.equal(result.state.moves, s.moves - 1)
  assert.equal(result.state.auto.left, s.auto.every)
  assert.equal(result.state.auto.dir, -1)
})

test('blocked check includes rotations even without legal swaps', () => {
  const s = board(['012', '120', '201'])
  assert.equal(blocked(s), true)
  const t = start(2)
  assert.equal([...swaps(t)].length, 0)
  assert.equal(blocked(t), false)
})

test('end state is immutable; restart and JSON resume are exact', () => {
  const s = start(1)
  s.moves = 1
  const losing = act(s, { dir: 1 })
  assert.equal(losing.state.status, 'lose')
  assert.equal(act(losing.state, { dir: 1 }).valid, false)
  const restarted = start(1)
  const mid = act(restarted, hint(restarted)).state
  const move = hint(mid)
  const victory = act(mid, move)
  assert.equal(victory.state.status, 'win')
  assert.equal(act(victory.state, move).valid, false)
  assert.deepEqual(act(JSON.parse(JSON.stringify(mid)), move), victory)
})

test('all campaign openings stable, previews exact in both directions, objectives reachable', () => {
  for (let level = 1; level <= 20; level++) {
    let s = start(level)
    assert.equal(blocked(s), false)
    for (const dir of [1, -1]) {
      const p = preview(s, dir)
      assert.equal(p.rng, s.rng)
      assert.equal(p.uid, s.uid)
      const events = act(s, { dir }).events
      const frame =
        events[1]?.type === 'fall' && events[1].state.uid === s.uid
          ? events[1]
          : events[0]
      assert.deepEqual(p.cells, frame.state.cells)
    }
    while (s.status === 'play') {
      assert.equal(matches(s).length, 0)
      assert.equal(fall(s), false)
      const result = act(s, hint(s))
      assert.ok(result.valid)
      s = result.state
    }
    assert.equal(s.status, 'win', 'level ' + level)
  }
})

test('seeded procedural stages are reproducible and solvable within budget', () => {
  for (let stage = 1; stage <= 10; stage++) {
    let s = start(stage, 20261229)
    assert.deepEqual(s, start(stage, 20261229))
    while (s.status === 'play') s = act(s, hint(s)).state
    assert.equal(s.status, 'win')
    assert.ok(s.moves > 0)
  }
})

test('both opening turns slide existing gems and make a match', () => {
  for (const dir of [-1, 1]) {
    const res = act(start(1), { dir })
    assert.equal(res.events[1].type, 'fall')
    assert.ok(res.state.score > 0)
  }
})
