import { adjacent, fall, open, turn, random } from './grid.js'
import { matches, blast } from './matches.js'
import { levelData, procedural } from './levels.js'

function copy(s) {
  return {
    ...s,
    auto: s.auto && { ...s.auto },
    cells: s.cells.map((c) => c && { ...c, gem: c.gem && { ...c.gem } }),
  }
}
export function preview(state, dir) {
  const s = copy(state)
  turn(s, dir)
  fall(s)
  return s
}
const movable = (c) => open(c) && c.gem && !c.gem.key
function swap(s, a, b) {
  const A = s.cells[a],
    B = s.cells[b]
  ;[A.gem, B.gem] = [B.gem, A.gem]
  return !!(
    (A.gem.special && B.gem.special) ||
    A.gem.special === 'prism' ||
    B.gem.special === 'prism'
  )
}
// The input is stable. Only lines crossing an exchanged cell can appear.
// Query a virtual exchange so callers can safely freeze or reuse the input.
function fits(s, i, other) {
  const color = s.cells[other].gem.color
  for (const step of [1, s.w]) {
    let count = 1
    for (const dir of [-1, 1]) {
      for (let d = 1; d <= 2; d++) {
        const j = i + d * step * dir
        if (step === 1 && Math.floor(j / s.w) !== Math.floor(i / s.w)) break
        if (j === other || s.cells[j]?.gem?.color !== color) break
        count++
      }
    }
    if (count >= 3) return true
  }
  return false
}
export function* swaps(s) {
  if (s.pure) return
  for (let a = 0; a < s.cells.length; a++) {
    if (!movable(s.cells[a])) continue
    for (const b of adjacent(s, a)) {
      if (a >= b || !movable(s.cells[b])) continue
      const A = s.cells[a].gem.special,
        B = s.cells[b].gem.special
      if (
        (A && B) ||
        A === 'prism' ||
        B === 'prism' ||
        fits(s, a, b) ||
        fits(s, b, a)
      )
        yield { a, b }
    }
  }
}
function resolve(state, action, record = true) {
  const s = copy(state)
  const events = []
  const emit = (type, props) => {
    if (record) events.push({ type, state: copy(s), ...props })
  }
  const invalid = () => ({ state, events, valid: false })
  if (state.status !== 'play') return invalid()
  let chain = 0
  function settle(move, pair) {
    for (let k = 0; k < 64; k++) {
      if (
        s.goal.type === 'key' &&
        !s.progress &&
        s.cells.some((c) => c?.exit && c.gem?.key)
      ) {
        s.progress = 1
        s.score += 500
        if (record) events.at(-1).state = copy(s)
      }
      const lines = matches(s)
      if (pair || lines.length) {
        chain++
        const { cleared, indices } = blast(s, lines, move, pair)
        s.combo = Math.max(chain, s.combo)
        if (s.goal.type === 'combo') s.progress = s.combo
        s.score += cleared * 10 * chain
        emit('pop', { indices, combo: chain })
        pair = false
        move = null
      }
      if (!fall(s, true)) break
      emit('fall')
    }
  }
  function rotate(dir) {
    turn(s, dir)
    emit('turn', { dir })
    if (fall(s)) emit('fall')
    settle()
  }
  const { dir, a, b } = action
  if (dir === 1 || dir === -1) {
    s.moves--
    rotate(dir)
  } else {
    if (
      s.pure ||
      !movable(s.cells[a]) ||
      !movable(s.cells[b]) ||
      !adjacent(s, a).includes(b)
    )
      return invalid()
    const pair = swap(s, a, b)
    emit('swap', { a, b })
    if (!pair && !matches(s).length) {
      swap(s, a, b)
      emit('swap', { a, b })
      return invalid()
    }
    s.moves--
    settle(action, pair)
  }
  if (s.auto && !--s.auto.left) {
    const scheduled = s.auto.dir
    s.auto.left = s.auto.every
    s.auto.dir *= -1
    rotate(scheduled)
  }
  if (s.progress >= s.goal.target) s.status = 'win'
  else if (!s.moves) s.status = 'lose'
  return { state: s, events, valid: true }
}
function signature(s) {
  const geometry = s.cells
    .map((c) =>
      !c
        ? ' '
        : c.wall
          ? '#'
          : (c.exit ? 'E' : '') +
            (c.gem?.key
              ? 'K'
              : c.gem
                ? c.gem.color + String(c.gem.special || '')
                : '-'),
    )
    .join('')
  return [s.w, s.progress, s.rng, geometry].join('/')
}
function rotationPath(s, limit) {
  const queue = [[s, []]]
  const seen = new Set()
  for (let n = 0; n < queue.length && n < 256; n++) {
    const [current, path] = queue[n]
    if (path.length >= limit) continue
    for (const dir of [1, -1]) {
      const next = resolve(current, { dir }, false).state
      const route = [...path, { dir }]
      if (next.status === 'win') return route
      if (next.status !== 'play') continue
      const id = signature(next)
      if (seen.has(id)) continue
      seen.add(id)
      queue.push([next, route])
    }
  }
  return null
}

export function blocked(s) {
  if (s.status !== 'play' || swaps(s).next().value) return false
  if (s.goal.type === 'key') return !rotationPath({ ...s, moves: 12 }, 12)
  let frontier = [s]
  for (let depth = 0; depth < 4; depth++) {
    const next = []
    for (const current of frontier)
      for (const dir of [1, -1]) {
        const t = resolve({ ...current, moves: 8 }, { dir }, false).state
        if (t.score > s.score || swaps(t).next().value) return false
        next.push(t)
      }
    frontier = next
  }
  return true
}

export function act(state, action) {
  const result = resolve(state, action)
  const s = result.state
  if (result.valid && blocked(s)) {
    // Pure puzzles can lose all productive routes. Restore their known
    // starting geometry without refunding turns or creating score.
    if (s.pure) {
      const initial = levelData(s.level)
      Object.assign(s, {
        w: initial.w,
        h: initial.h,
        cells: initial.cells,
        rng: initial.rng,
        uid: initial.uid,
      })
    } else {
      // Choose only stable replacements, retaining anchors, fixtures,
      // and the identity and powers of every piece.
      for (let k = 0; k < 40; k++) {
        const candidate = copy(s)
        for (const c of candidate.cells)
          if (c?.gem && !c.gem.special && !c.gem.key)
            c.gem.color = random(s, s.colors)
        if (matches(candidate).length || blocked(candidate)) continue
        s.cells = candidate.cells
        break
      }
    }
    // A very small compartment may have no valid recolouring at all.
    // Recover a verified opening, preserving the remaining action budget.
    if (blocked(s)) {
      const reset = s.procedural
        ? s.opening
          ? levelData(s.level, s.opening)
          : levelData(1)
        : levelData(s.level)
      Object.assign(s, {
        w: reset.w,
        h: reset.h,
        cells: reset.cells,
        rng: reset.rng,
        uid: reset.uid,
      })
    }
    result.events.push({ type: 'shuffle', state: copy(s) })
  }
  return result
}
export function hint(s) {
  if (s.status !== 'play') return null
  if (s.pure) {
    const path = rotationPath(s, s.moves)
    if (path) return path[0]
  }
  let best = -Infinity,
    choice
  for (const a of [{ dir: 1 }, { dir: -1 }, ...swaps(s)]) {
    const t = resolve(s, a, false).state
    const score = (t.progress - s.progress) * 1000 + t.score - s.score
    if (score > best) {
      best = score
      choice = a
    }
  }
  return choice
}

export function start(level, seed) {
  if (seed === undefined) return levelData(level)
  const params = procedural(level, seed)
  for (let attempt = 0; attempt < 12; attempt++) {
    const s = levelData(level, params)
    s.seed = seed
    s.procedural = true
    s.opening = params.slice()
    let t = s
    while (t.status === 'play' && t.moves > 1) t = act(t, hint(t)).state
    if (t.status === 'win') return s
    params[6] = (params[6] + 1) >>> 0
  }
  const fallback = levelData(1)
  Object.assign(fallback, { level, seed, procedural: true, opening: undefined })
  return fallback
}
