// Optional longer deterministic soak test. Run with node tests/stress.mjs
import assert from 'node:assert/strict'
import { start, act, blocked, swaps } from '../src/engine.js'
import { matches } from '../src/matches.js'
import { fall, random } from '../src/grid.js'
const source = { rng: 7832 }
let sessions = 0,
  turns = 0,
  reshuffles = 0,
  wins = 0
for (let round = 0; round < 50; round++)
  for (let level = 1; level <= 20; level++) {
    let s = start(level)
    sessions++
    while (s.status === 'play') {
      const actions = [{ dir: 1 }, { dir: -1 }, ...swaps(s)]
      const action = actions[random(source, actions.length)]
      const res = act(s, action)
      assert.ok(res.valid)
      assert.equal(res.state.moves, s.moves - 1)
      if (res.events.some((e) => e.type === 'shuffle')) reshuffles++
      turns++
      s = res.state
      assert.ok(!blocked(s))
      assert.equal(matches(s).length, 0)
      assert.equal(fall(s), false)
      assert.ok(s.cells.every((c) => !c?.ice || c.gem))
    }
    if (s.status === 'win') wins++
  }
console.log({ sessions, turns, reshuffles, wins })
