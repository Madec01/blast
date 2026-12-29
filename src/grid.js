export const adjacent = (s, i) =>
  [
    i - s.w,
    i + s.w,
    ...(i % s.w ? [i - 1] : []),
    ...(i % s.w < s.w - 1 ? [i + 1] : []),
  ].filter((j) => s.cells[j])
export function turn(s, dir) {
  const { w, h, cells } = s
  s.cells = Array(cells.length)
  cells.forEach((c, i) => {
    const x = i % w,
      y = Math.floor(i / w)
    const g = c?.gem
    if (g?.special === 'v' || g?.special === 'h')
      g.special = g.special === 'v' ? 'h' : 'v'
    s.cells[dir === 1 ? x * h + h - 1 - y : (w - 1 - x) * h + y] = c
  })
  s.w = h
  s.h = w
}
export function random(s, n) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
  return Math.floor((s.rng * n) / 4294967296)
}
export const open = (c) => c && !c.wall && !c.block && !c.ice
export function makeGem(s) {
  return { id: ++s.uid, color: random(s, s.colors) }
}
// Gravity never crosses a mask edge or a pinned tile. Boundary-fed lanes
// share a finite inventory so the next turn always has room to slide.
export function fall(s, refill = false) {
  const { cells, w } = s
  let changed = false
  for (let i = cells.length - 1; i >= 0; i--) {
    const c = cells[i]
    if (!open(c) || !c.gem) continue
    let j = i
    while (open(cells[j + w]) && !cells[j + w].gem) j += w
    if (j !== i) {
      cells[j].gem = c.gem
      c.gem = null
      changed = true
    }
  }
  if (!refill) return changed
  let supply = s.capacity - cells.filter((c) => c?.gem).length
  const slots = []
  for (let x = 0; x < w; x++) {
    for (let i = x; open(cells[i]) && !cells[i].gem; i += w) slots.push(i)
  }
  slots.sort((a, b) => b - a)
  for (const i of slots) {
    if (supply-- <= 0) break
    cells[i].gem = makeGem(s)
    changed = true
  }
  return changed
}
