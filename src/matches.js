import { adjacent } from './grid.js'
export function matches(s) {
  const { cells, w } = s
  const lines = []
  for (const step of [1, w]) {
    const color = (i) => cells[i]?.gem?.color ?? -1
    const next = (i) => (step === 1 && i % w === w - 1 ? -1 : i + step)
    for (let i = 0; i < cells.length; i++) {
      const n = color(i)
      if (n < 0 || ((step !== 1 || i % w) && color(i - step) === n)) continue
      const group = [i]
      for (let j = next(i); color(j) === n; j = next(j)) group.push(j)
      if (group.length >= 3) lines.push({ group, axis: step === 1 ? 'h' : 'v' })
    }
  }
  return lines
}
export function blast(s, lines, swap, pair) {
  const hit = new Set(),
    create = new Map(),
    first = new Map()
  const gem = (i) => s.cells[i]?.gem
  // Intersecting runs make a single bomb at the first junction.
  for (const line of lines) {
    for (const i of line.group) {
      hit.add(i)
      const other = first.get(i)
      if (other) {
        if (!other.cross && !line.cross) create.set(i, 'bomb')
        other.cross = line.cross = true
      } else first.set(i, line)
    }
  }
  for (const { group, axis, cross } of lines) {
    if (cross || group.length < 4) continue
    const order = [
      swap?.b,
      swap?.a,
      group[Math.floor(group.length / 2)],
      ...group,
    ]
    const anchor = order.find((i) => group.includes(i) && !gem(i).special)
    if (anchor !== undefined)
      create.set(anchor, group.length >= 5 ? 'prism' : axis)
  }
  const { w, cells } = s
  const add = (i) => {
    if (cells[i] && !gem(i)?.key) hit.add(i)
  }
  function effect(i, kind, r = 1, color = gem(i)?.color) {
    cells.forEach((_, j) => {
      const x = Math.abs((j % w) - (i % w)),
        y = Math.abs(Math.floor(j / w) - Math.floor(i / w))
      if (
        (kind === 'h' && y < r) ||
        (kind === 'v' && x < r) ||
        (kind === 'bomb' && Math.max(x, y) <= r) ||
        (kind === 'prism' && gem(j)?.color === color)
      )
        add(j)
    })
  }
  const active = new Set()
  if (pair) {
    const { a, b } = swap
    const A = gem(a),
      B = gem(b)
    add(a)
    add(b)
    active.add(a)
    active.add(b)
    if (A.special === 'prism' || B.special === 'prism') {
      const other = A.special === 'prism' ? B : A
      cells.forEach((_, i) => {
        if (other.special === 'prism') add(i)
        else if (gem(i)?.color === other.color) {
          add(i)
          if (other.special) effect(i, other.special)
        }
      })
    } else if (A.special === 'bomb' && B.special === 'bomb')
      effect(b, 'bomb', 3)
    else {
      const r = [A, B].some((g) => g.special === 'bomb') ? 2 : 1
      for (const i of [a, b]) for (const axis of ['h', 'v']) effect(i, axis, r)
    }
  }
  for (const i of hit) {
    if (active.has(i) || !gem(i)?.special) continue
    effect(i, gem(i).special)
  }
  let cleared = 0,
    earned = 0
  const blocks = new Set()
  for (const i of hit) {
    const c = cells[i]
    if (c.block) blocks.add(i)
    if (!c.gem || c.gem.key) continue
    for (const j of adjacent(s, i)) if (cells[j].block) blocks.add(j)
    if (s.goal.type === 'ice' && c.ice) earned++
    if (s.goal.type === 'collect' && c.gem.color === s.goal.color) earned++
    c.ice = false
    if (create.has(i)) {
      c.gem = { ...c.gem, special: create.get(i) }
      if (s.goal.type === 'special') earned++
    } else c.gem = null
    cleared++
  }
  for (const i of blocks) cells[i].block = false
  if (s.goal.type === 'block') earned += blocks.size
  if (s.goal.type === 'clear') earned += cleared
  s.progress += earned
  return {
    indices: [...hit, ...blocks].filter((i, k, a) => a.indexOf(i) === k),
    cleared,
  }
}
