import { makeGem, random } from './grid.js'

// Space is off-board. The mask rotates with all fixtures.
const shapes = {
  square: Array(7).fill('.......'),
  L: [
    '....   ',
    '....   ',
    '....   ',
    '....   ',
    '.......',
    '.......',
    '.......',
  ],
  lake: ['.......', '.......', '..*.*..', '...*...', '..*.*..', '.......'],
  arch: [
    '.......',
    '.......',
    '..XXX..',
    '..X.X..',
    '.......',
    '.......',
    '.......',
  ],
  cross: [
    '  ...  ',
    '  ...  ',
    '.......',
    '.......',
    '.......',
    '  ...  ',
    '  ...  ',
  ],
  ring: [
    '.......',
    '.......',
    '..   ..',
    '..   ..',
    '..   ..',
    '.......',
    '.......',
  ],
  hour: [
    '.......',
    '.......',
    ' ..... ',
    '  ...  ',
    ' ..... ',
    '.......',
    '.......',
  ],
  stairs: [
    '...    ',
    '....   ',
    '.....  ',
    ' ..... ',
    '  .....',
    '   ....',
    '    ...',
  ],
  bridge: [
    '... ...',
    '... ...',
    '... ...',
    '.......',
    '... ...',
    '... ...',
    '... ...',
  ],
  gate: [
    '.......',
    '.......',
    '..#.#..',
    '..#.#..',
    '..#.#..',
    '.......',
    '.......',
  ],
  frost: [
    '...*...',
    '.......',
    '.** **.',
    '..   ..',
    '.** **.',
    '.......',
    '...*...',
  ],
  tower: [
    '.......',
    '...X...',
    '...X...',
    '..XXX..',
    '...X...',
    '...X...',
    '.......',
  ],
  T: [
    '.......',
    '.......',
    '.......',
    '  ...  ',
    '  ...  ',
    '  ...  ',
    '  ...  ',
  ],
  door: ['E......', '.......', '.......', '.......', '.......'],
  maze: [
    '......E',
    '.......',
    '...#...',
    '..##...',
    '.......',
    '.......',
    '.......',
  ],
  cage: [
    '....E..',
    '.......',
    '.##.##.',
    '.......',
    '.#...#.',
    '.......',
    '.......',
  ],
  vault: [
    '.......',
    '.......',
    '.X.#.X.',
    '..XXX..',
    '.X.#.X.',
    '.......',
    '.......',
  ],
}
// mask, goal, count, turns, colors, empty cells, seed, auto interval, color, pure
export const campaign = [
  ['square', 'collect', 6, 16, 6, 0, 589],
  ['L', 'clear', 9, 14, 4, 8, 169, 0, 0, true],
  ['square', 'combo', 2, 14, 5, 9, 43, 4],
  ['lake', 'ice', 5, 16, 4, 3, 14],
  ['hour', 'collect', 12, 12, 5, 8, 15, 3, 2],
  ['arch', 'block', 5, 12, 5, 6, 19],
  ['cross', 'clear', 22, 10, 4, 9, 17, 0, 0, true],
  ['gate', 'special', 3, 15, 5, 6, 22],
  ['ring', 'collect', 14, 14, 4, 8, 10, 3, 3],
  ['door', 'key', 1, 9, 5, 22, 39, 0, 0, true],
  ['T', 'combo', 3, 12, 4, 6, 49],
  ['stairs', 'clear', 50, 13, 4, 6, 22, 3],
  ['tower', 'block', 7, 14, 5, 8, 23, 4],
  ['maze', 'key', 1, 11, 5, 32, 17, 0, 0, true],
  ['bridge', 'special', 4, 15, 4, 8, 25],
  ['frost', 'ice', 10, 18, 4, 0, 14, 4],
  ['hour', 'combo', 3, 10, 4, 11, 27, 0, 0, true],
  ['vault', 'block', 7, 13, 5, 8, 14, 3],
  ['cage', 'key', 1, 13, 5, 34, 29, 0, 0, true],
  ['square', 'combo', 5, 14, 5, 9, 18, 3],
]

export function procedural(level, seed) {
  const salt = { rng: (seed ^ Math.imul(level, 0x9e3779b1)) >>> 0 }
  const index = random(salt, 9)
  const shape = [
    'square',
    'L',
    'gate',
    'hour',
    'stairs',
    'T',
    'ring',
    'cross',
    'bridge',
  ][index]
  const difficulty = Math.min(8, level - 1)
  const type = ['collect', 'special', 'clear', 'combo'][random(salt, 4)]
  const target = {
    collect: 8 + difficulty,
    special: 2 + Math.floor(difficulty / 3),
    clear: 32 + difficulty * 4,
    combo: 2 + Math.floor(difficulty / 4),
  }[type]
  const colors = 4 + (level > 3 ? 1 : 0)
  return [
    shape,
    type,
    target,
    16 - Math.floor(difficulty / 2),
    colors,
    4 + random(salt, 5),
    salt.rng,
    level > 2 ? 3 : 0,
    random(salt, colors),
  ]
}
export function levelData(level, params = campaign[level - 1]) {
  const [
    shape,
    type,
    target,
    moves,
    colors,
    gap,
    rng,
    every,
    color = 0,
    pure = false,
  ] = params
  const mask = shapes[shape]
  const cells = mask
    .join('')
    .split('')
    .map((v) =>
      v === ' '
        ? null
        : {
            gem: null,
            wall: v === '#',
            ice: v === '*',
            block: v === 'X',
            exit: v === 'E',
          },
    )
  const s = {
    level,
    w: mask[0].length,
    h: mask.length,
    cells,
    goal: { type, target, color },
    moves,
    colors,
    seed: rng,
    rng,
    progress: 0,
    combo: 0,
    uid: 0,
    status: 'play',
    score: 0,
    pure,
    auto: every ? { dir: 1, left: every, every } : null,
  }
  const indices = cells
    .map((c, i) => (c && !c.block && !c.wall ? i : -1))
    .filter((i) => i >= 0)
  s.capacity = indices.length - gap
  for (let k = 0; k < gap; k++) {
    const tops = indices.filter(
      (i) => !cells[i].ice && !indices.includes(i - s.w),
    )
    indices.splice(indices.indexOf(tops[random(s, tops.length)]), 1)
  }
  for (const i of indices) {
    const c = cells[i]
    c.gem = makeGem(s)
    const same = (j) => cells[j]?.gem?.color === c.gem.color
    while (
      (i % s.w >= 2 && same(i - 1) && same(i - 2)) ||
      (same(i - s.w) && same(i - 2 * s.w))
    )
      c.gem.color = random(s, colors)
  }
  // Two open corners let either first rotation start a match.
  if (params === campaign[0]) {
    cells[0].gem = cells[6].gem = null
    s.capacity -= 2
  }
  if (type === 'key') {
    const key = cells[indices[random(s, indices.length)]].gem
    key.color = -1
    key.key = true
    s.capacity = 0
  }
  return s
}
