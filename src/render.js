const board = document.querySelector('canvas'),
  ctx = board.getContext('2d')
let sprites = [],
  resolution = 0
const gems = Array.from({ length: 6 }, (_, i) =>
  Object.assign(new Image(), { src: 'public/g' + i + '.png' }),
)
export const ready = Promise.all(gems.map((i) => i.decode()))
const colors = [
  '#ff366f',
  '#3abfff',
  '#28ffaf',
  '#ffdf39',
  '#cd73ff',
  '#ff872d',
]
const gold = ['#fffac9', '#ffdb70', '#e57822', '#ffdc56', '#a24313']
const TAU = Math.PI * 2
const span = (s) => Math.max(s.w, s.h) + 0.66
export function cellAt(s, x, y) {
  const r = board.parentElement.getBoundingClientRect()
  const u = Math.floor(((x - r.x) / r.width - 0.5) * span(s) + s.w / 2)
  const v = Math.floor(((y - r.y) / r.height - 0.5) * span(s) + s.h / 2)
  return u < 0 || u >= s.w || v < 0 || v >= s.h ? -1 : v * s.w + u
}
function gradient(y, h, list) {
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  list.forEach((v, i) => g.addColorStop(i / (list.length - 1), v))
  return g
}
function rect(x, y, w, h, r, c) {
  ctx.fillStyle = Array.isArray(c) ? gradient(y, h, c) : c
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
function line(path, c, w) {
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = c
  ctx.beginPath()
  for (const [x, y] of path) ctx.lineTo(x, y)
  ctx.stroke()
}
function ring(x, y, r, c, width) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.strokeStyle = c
  ctx.lineWidth = width
  ctx.stroke()
}
function frame({ w, h }, angle, theme) {
  const layer = (pad, c, dy = 0) =>
    rect(-pad, -pad + dy, w + 2 * pad, h + 2 * pad, 0.13 + pad, c)
  layer(0.312, '#25134688', 0.12)
  layer(0.302, '#32154e', 0.07)
  layer(0.29, gold)
  layer(0.231, ['#9062ce', '#381569', '#5135a1'])
  layer(0.137, ['#f29539', '#fff7a4', '#ab5423'])
  layer(0.1, '#120d34')
  for (const x of [-0.088, w + 0.088])
    for (const y of [-0.088, h + 0.088]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(-angle * 1.5)
      ring(0, 0, 0.142, '#321742', 0.1)
      for (let i = 0; i < 8; i++) {
        ctx.rotate(TAU / 8)
        rect(-0.038, -0.18, 0.076, 0.085, 0.014, '#ffb938')
      }
      ring(0, 0, 0.107, gradient(-0.14, 0.28, gold), 0.084)
      rect(-0.067, -0.067, 0.134, 0.134, 0.067, [
        '#faffff',
        '#46ffff',
        '#1254ad',
      ])
      ctx.restore()
    }
}
function tile(c, i, s, theme) {
  const x = i % s.w,
    y = Math.floor(i / s.w)
  const base = [
    ['#332969', '#292157'],
    ['#1b436b', '#14355d'],
    ['#52255d', '#391950'],
  ][theme]
  rect(x + 0.012, y + 0.012, 0.976, 0.976, 0.103, '#514388')
  rect(x + 0.012, y + 0.008, 0.976, 0.95, 0.1, base[(x + y) % 2])
  if (c.wall || c.block) {
    rect(
      x + 0.045,
      y + 0.045,
      0.91,
      0.91,
      0.14,
      c.wall ? ['#bcbedd', '#34305d'] : gold,
    )
    rect(
      x + 0.12,
      y + 0.12,
      0.76,
      0.76,
      0.1,
      c.wall ? '#545280' : ['#e9944f', '#894326'],
    )
    if (c.block)
      for (const d of [1, -1])
        line(
          [
            [x + 0.22, y + 0.5 + d * 0.28],
            [x + 0.78, y + 0.5 - d * 0.28],
          ],
          '#ffd078',
          0.11,
        )
  }
  if (c.exit) {
    ring(x + 0.5, y + 0.5, 0.4, '#ffcf47', 0.055)
    rect(x + 0.34, y + 0.27, 0.32, 0.32, 0.16, '#ffe085')
    rect(x + 0.43, y + 0.42, 0.14, 0.33, 0.04, '#ffe085')
  }
}
function jewel(g, x, y, k, rot, theme, squash) {
  ctx.save()
  ctx.translate(x + 0.5, y + 0.5)
  ctx.scale(k * (1 + squash), k * (1 - squash))
  ctx.rotate(rot)
  if (g.key) {
    ring(-0.15, -0.15, 0.202, '#ffcc39', 0.105)
    line(
      [
        [0, 0],
        [0.32, 0.32],
        [0.41, 0.23],
      ],
      '#ffe36a',
      0.107,
    )
    line(
      [
        [0.2, 0.2],
        [0.29, 0.11],
      ],
      '#ffe36a',
      0.1,
    )
  } else {
    rect(-0.34, -0.19, 0.68, 0.59, 0.29, '#09042d70')
    ctx.drawImage(sprites[g.color], -0.5, -0.51, 1, 1)
    if (theme === 1) ring(0, 0, 0.44, '#e3fcff77', 0.024)
    if (theme === 2) ring(0, 0, 0.44, '#ffe79199', 0.032)
  }
  if (g.special) {
    const t = g.special
    ctx.shadowColor = 'white'
    ctx.shadowBlur = 6
    ctx.rotate(-rot)
    if (t === 'v') ctx.rotate(Math.PI / 2)
    if (t === 'bomb') {
      ring(0, 0, 0.23, 'white', 0.055)
      for (let j = 0; j < 8; j++) {
        ctx.rotate(TAU / 8)
        line(
          [
            [0.3, 0],
            [0.39, 0],
          ],
          'white',
          0.045,
        )
      }
    } else if (t === 'prism') {
      colors.forEach((c, j) => ring(0, 0, 0.36 - j * 0.055, c, 0.065))
      ring(0, 0, 0.4, 'white', 0.044)
    } else
      for (let d of [-1, 1]) {
        line(
          [
            [-0.4, d * 0.061],
            [0.4, d * 0.061],
          ],
          'white',
          0.061,
        )
      }
  }
  ctx.restore()
}
export function paint(
  s,
  { before, type, dir, indices = [], combo = 1 } = {},
  t = 1,
  { selected = [], ghost = false, theme = 0, reduced = false } = {},
) {
  const size = Math.round(board.clientWidth * Math.min(devicePixelRatio, 2))
  if (board.width !== size) board.width = board.height = size
  const p = type === 'pop' ? before : s
  const z = size / (span(p) * 1.35)
  ctx.resetTransform()
  ctx.clearRect(0, 0, size, size)
  ctx.translate(size / 2, size / 2)
  if (resolution !== Math.ceil(z * 1.1)) {
    resolution = Math.ceil(z * 1.1)
    sprites = gems.map((img) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = resolution
      const c = canvas.getContext('2d')
      c.imageSmoothingQuality = 'high'
      c.drawImage(img, 0, 0, resolution, resolution)
      return canvas
    })
  }
  const turn = type === 'turn',
    angle = turn
      ? ((-dir * Math.PI) / 2) * (Math.cos(t * Math.PI * 0.57) * (1 - t) ** 0.7)
      : 0
  const scale = z * (turn ? 1 - 0.217 * Math.sin(Math.PI * t) : 1)
  ctx.scale(scale, scale)
  ctx.rotate(angle)
  ctx.translate(-p.w / 2, -p.h / 2)
  frame(p, angle, theme)
  p.cells.forEach((c, i) => {
    if (c) tile(c, i, p, theme)
  })
  const src = new Map()
  if (before)
    before.cells.forEach((c, i) => {
      if (c?.gem) src.set(c.gem.id, i)
    })
  // Give each incoming gem its own slot above its column.
  if (type === 'fall') {
    const depth = Array(p.w).fill(0)
    for (let i = p.cells.length - 1; i >= 0; i--) {
      const id = p.cells[i]?.gem?.id,
        x = i % p.w
      if (id != null && !src.has(id)) src.set(id, x - p.w * ++depth[x])
    }
  }
  const dt =
    type === 'fall'
      ? Math.min(1, (t / 0.83) ** 2)
      : 0.5 - 0.5 * Math.cos(t * Math.PI)
  ctx.save()
  ctx.beginPath()
  ctx.rect(-0.06, -0.06, p.w + 0.12, p.h + 0.12)
  ctx.clip()
  p.cells.forEach((c, i) => {
    if (!c) return
    const x = i % p.w,
      y = Math.floor(i / p.w)
    if (selected.includes(i)) {
      rect(x, y, 1, 1, 0.14, '#fff78d66')
      ctx.lineWidth = 0.055
      ctx.strokeStyle = '#fffcc3'
      ctx.stroke()
    }
    if (!c.gem) return
    const g = c.gem,
      from = src.get(g.id),
      burst = indices.includes(i)
    let u = x,
      v = y,
      k = selected.includes(i) ? 1.09 : 1,
      b = 0
    if (type === 'fall' || type === 'swap') {
      u += ((from == null || from < 0 ? x : from % p.w) - x) * (1 - dt)
      v += ((from == null ? -1 : Math.floor(from / p.w)) - y) * (1 - dt)
      if (from !== i && t > 0.83)
        b = 0.094 * Math.sin(((t - 0.83) * Math.PI) / 0.17)
    }
    if (burst)
      k = t < 0.27 ? 1 + t * 0.68 : Math.max(0, 1.18 - (t - 0.27) * 3.9)
    ctx.globalAlpha = ghost ? 0.58 : 1
    if (k > 0) jewel(g, u, v, k, -angle, theme, b)
    ctx.globalAlpha = 1
    if (c.ice) {
      rect(x + 0.04, y + 0.04, 0.92, 0.92, 0.14, '#75edff66')
      ctx.lineWidth = 0.062
      ctx.strokeStyle = '#abfaff'
      ctx.stroke()
      line(
        [
          [x + 0.1, y + 0.52],
          [x + 0.4, y + 0.34],
          [x + 0.27, y + 0.08],
        ],
        '#fff',
        0.043,
      )
    }
  })
  ctx.restore()
  if (reduced || type !== 'pop') return
  const f = Math.max(0, (t - 0.21) / 0.79)
  for (const i of indices) {
    const x = (i % p.w) + 0.5,
      y = Math.floor(i / p.w) + 0.5,
      g = p.cells[i]?.gem
    ctx.save()
    ctx.globalAlpha = Math.min(1, (1 - f) * 2)
    if (g?.special) {
      ctx.shadowBlur = 12
      ctx.shadowColor = 'white'
      if (g.special === 'h')
        line(
          [
            [0, y],
            [p.w, y],
          ],
          'white',
          0.19 * (1 - f),
        )
      else if (g.special === 'v')
        line(
          [
            [x, 0],
            [x, p.h],
          ],
          'white',
          0.19 * (1 - f),
        )
      else ring(x, y, 2 * f, '#ffedab', 0.11 * (1 - f))
    }
    ring(x, y, 0.58 * f, '#fff9', 0.07 * (1 - f))
    for (let j = 0; j < Math.min(15, 6 + combo); j++) {
      const a = i + j * 2.39,
        r =
          (0.62 + 0.38 * Math.cos(23 * j)) *
          (1 - (1 - f) ** 2) *
          Math.min(1.7, 1 + 0.12 * combo)
      ctx.save()
      ctx.translate(x + r * Math.sin(a), y + r * Math.cos(a) + f * f * 0.38)
      ctx.rotate(a + 5 * f)
      rect(
        -0.056,
        -0.08,
        0.112,
        0.16,
        0.03,
        j % 3 ? colors[g?.color] || '#fff' : 'white',
      )
      ctx.restore()
    }
    ctx.restore()
  }
}
