import { start, act, preview, hint } from './engine.js'
import { paint, ready } from './render.js'
import { bind } from './input.js'
import { configure, sound } from './audio.js'
import { load, record, save } from './save.js'
import { icon } from './icons.js'
const $ = (s) => document.querySelector(s)
const data = load(),
  options = data.options
const theme = () => data.skin ?? Math.floor((state.level - 1) / 7) % 3
const foot = $('footer'),
  dialog = $('dialog')
const aims = {
  collect: 'Aligne 3 gemmes pour récolter les cœurs',
  clear: 'Aligne 3 gemmes ou plus',
  combo: 'Enchaîne les associations en un coup',
  key: 'Guide la clé vers la serrure',
  ice: 'Aligne les gemmes gelées',
  block: 'Fais éclater les gemmes près des caisses',
  special: 'Aligne 4 gemmes pour créer un pouvoir',
}
let state = data.state || start(1),
  selected = [],
  busy = false,
  ghost = false
for (const id of ['menu', 'settings', 'hint', 'left', 'right'])
  $('#' + id).innerHTML = icon(['left', 'right'].includes(id) ? 'turn' : id)
function hud(s) {
  const { goal: g, auto } = s
  $('#level').textContent =
    data.mode === 'campaign'
      ? 'Niveau ' + s.level
      : data.mode === 'daily'
        ? 'Défi du jour'
        : 'Infini · ' + s.level
  $('#moves').textContent = s.moves
  $('#score').textContent = s.score.toLocaleString('fr')
  const amount = Math.min(s.progress, g.target) + '/' + g.target
  const el =
    g.type === 'collect'
      ? '<img alt="Gemme" src="public/g' + g.color + '.png">'
      : g.type === 'combo'
        ? '×'
        : icon(g.type)
  const goalLabel = g.type === 'combo' ? '×' + g.target : el + amount
  if ($('#goal').dataset.value !== goalLabel) {
    $('#goal').dataset.value = goalLabel
    $('#goal').innerHTML = goalLabel
  }
  $('#progress').max = g.target
  $('#progress').value = s.progress
  const instruction =
    (s.pure ? 'Rotation seule · ' : '') +
    (g.type === 'collect' && g.color !== 0
      ? 'Récolte les gemmes indiquées'
      : aims[g.type])
  foot.textContent = auto
    ? 'Rotation à ' +
      (auto.dir === 1 ? 'droite' : 'gauche') +
      ' dans ' +
      auto.left +
      ' coup' +
      (auto.left > 1 ? 's' : '') +
      (' · ' + instruction)
    : instruction
}
function draw() {
  ghost = false
  if (busy) return
  hud(state)
  paint(state, {}, 1, { selected, theme: theme() })
}
function reset() {
  selected = []
  document
    .querySelectorAll('.pulse')
    .forEach((b) => b.classList.remove('pulse'))
}
function enter(level, mode = data.mode, seed = data.seed) {
  dialog.close()
  reset()
  data.mode = mode
  data.seed = seed
  state = start(level, mode === 'campaign' ? undefined : seed)
  record(data, state)
  scene()
  draw()
}
function scene() {
  const world = Math.floor((state.level - 1) / 7) % 3
  $('#sky').style.backgroundImage =
    'url(public/' +
    [innerWidth < innerHeight ? 'portrait' : 'garden', 'sunset', 'stars'][
      world
    ] +
    '.webp)'
}
function animate(event, before) {
  const { type, state: s, combo = 1 } = event
  const ms =
    { swap: 135, pop: 196, fall: 214, turn: 390, shuffle: 210 }[type] || 200
  const duration = options.reduced ? 42 : ms * (options.fast ? 0.48 : 1)
  const frame = { ...event, before }
  sound(type, combo)
  if (type === 'pop') {
    if (event.indices.some((i) => before.cells[i]?.gem?.special))
      sound('bomb', combo)
    if (combo > 1) {
      const label = $('#combo')
      label.textContent = '×' + combo
      if (!options.reduced)
        label.animate(
          [
            { opacity: 0, transform: 'scale(.55)' },
            { opacity: 1, transform: 'scale(1.05)', offset: 0.28 },
            { opacity: 0, transform: 'translateY(-42%)' },
          ],
          duration * 1.65,
        )
      if (options.vibration && combo >= 3) navigator.vibrate?.(18)
    }
  }
  return new Promise((resolve) => {
    let begin,
      last = -Infinity
    requestAnimationFrame(function tick(time) {
      begin ??= time
      const t = Math.min(1, (time - begin) / duration)
      if (!options.lite || time - last >= 32 || t === 1) {
        paint(s, frame, options.reduced ? 1 : t, {
          theme: theme(),
          reduced: options.reduced,
        })
        last = time
      }
      if (t < 1) requestAnimationFrame(tick)
      else {
        if (type === 'fall') sound('land')
        resolve()
      }
    })
  })
}
async function play(action) {
  if (busy || dialog.open || state.status !== 'play') return
  reset()
  const result = act(state, action)
  busy = true
  record(data, result.state)
  for (const event of result.events) {
    await animate(event, state)
    if (
      event.state.progress >= state.goal.target &&
      state.progress < state.goal.target
    )
      sound('goal')
    state = event.state
    hud(state)
  }
  state = result.state
  busy = false
  draw()
  if (result.events.some((e) => e.type === 'shuffle'))
    foot.textContent = 'Plus de combinaison · Grille réorganisée'
  if (!result.valid) foot.textContent = 'Échange sans effet · aucun coup perdu'
  if (state.status !== 'play') {
    sound(state.status)
    finish()
  }
}
bind({
  get: () => (!busy && !dialog.open && state.status === 'play' ? state : null),
  play,
  draw,
  show(dir) {
    if (busy || dialog.open) return
    reset()
    ghost = true
    paint(preview(state, dir), {}, 1, { ghost, theme: theme() })
    foot.textContent = 'Relâche pour tourner · Glisse dehors pour annuler'
  },
  select(a) {
    const b = selected.length === 1 ? selected[0] : -1
    reset()
    if (
      b >= 0 &&
      (Math.abs(a - b) === state.w ||
        (Math.abs(a - b) === 1 &&
          Math.floor(a / state.w) === Math.floor(b / state.w)))
    )
      return play({ a: b, b: a })
    selected = a === b ? [] : [a]
    sound('select')
    draw()
  },
})
$('#hint').onclick = () => {
  if (busy || ghost) return
  reset()
  const a = hint(state)
  if (!a) return
  if (a.dir) $(a.dir === 1 ? '#right' : '#left').classList.add('pulse')
  else selected = [a.a, a.b]
  draw()
  foot.textContent = a.dir
    ? 'Tourne vers la ' + (a.dir === 1 ? 'droite' : 'gauche')
    : 'Échange les deux gemmes éclairées'
}
function panel(title, body = '') {
  dialog.innerHTML = '<h2>' + title + '</h2>' + body
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function button(title, fn, primary = false, parent = dialog) {
  const b = document.createElement('button')
  b.textContent = title
  b.onclick = fn
  b.disabled = !fn
  if (primary) b.className = 'primary'
  parent.append(b)
}
const close = () => dialog.close()
const retry = () => enter(state.level)
function finish() {
  const win = state.status === 'win'
  panel(
    win ? 'Bravo !' : 'Plus de coups',
    '<p>' + state.score + ' points · Cascade ×' + state.combo + '</p>',
  )
  if (
    win &&
    data.mode !== 'daily' &&
    (data.mode !== 'campaign' || state.level < 20)
  )
    button(
      data.mode === 'endless' ? 'Étape suivante' : 'Niveau suivant',
      () => enter(state.level + 1),
      true,
    )
  button('Rejouer', retry, !win)
  button('Campagne', campaign)
  button('Menu', menu)
}
function campaign() {
  panel('Campagne')
  for (let w = 0; w < 3; w++) {
    dialog.insertAdjacentHTML(
      'beforeend',
      '<p>' +
        ['Jardin de cristaux', 'Archipel solaire', 'Grottes stellaires'][w] +
        '</p><div class="grid"></div>',
    )
    for (let i = 1 + w * 7; i <= Math.min(20, 7 + w * 7); i++)
      button(
        i,
        i <= data.unlocked ? () => enter(i, 'campaign') : null,
        !!data.records[i],
        dialog.lastElementChild,
      )
  }
  button('Retour', menu)
}
function menu() {
  if (busy || ghost) return
  panel(
    'BLAST',
    '<small>Record ' +
      data.score +
      ' · Cascade ×' +
      data.combo +
      ' · Infini ' +
      data.stage +
      '</small>',
  )
  if (state.status === 'play') button('Reprendre', close, true)
  button('Recommencer', retry)
  button('Campagne', campaign)
  const day = Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
  button('Défi du jour' + (day === data.daily ? ' · Réussi' : ''), () =>
    enter(1, 'daily', day),
  )
  button('Mode infini', () => enter(1, 'endless', Date.now() >>> 0))
  button('Collection', collection)
  button('Comment jouer', help)
}
function collection() {
  const n = Object.keys(data.records).length
  panel(
    'Collection',
    '<p>' +
      n +
      '/20 niveaux · ' +
      [n > 0, data.combo >= 3, !!data.daily, data.stage >= 5].filter(Boolean)
        .length +
      '/4 succès</p><p>' +
      ['Première victoire', 'Cascade ×3', 'Défi du jour', 'Infini 5']
        .map(
          (a, i) =>
            a +
            ([n > 0, data.combo >= 3, !!data.daily, data.stage >= 5][i]
              ? ' · obtenu'
              : ''),
        )
        .join('<br>') +
      '</p>',
  )
  ;['Améthyste', 'Lagon', 'Aurore'].forEach((name, i) =>
    button(
      name + (n < i * 5 ? ' · ' + i * 5 + ' victoires' : ''),
      n >= i * 5
        ? () => {
            data.skin = i
            save(data)
            draw()
            collection()
          }
        : null,
      theme() === i,
    ),
  )
  button(
    'Décor du monde',
    () => {
      data.skin = null
      save(data)
      draw()
      collection()
    },
    data.skin == null,
  )
  button('Retour', menu)
}
function help() {
  panel(
    'Comment jouer',
    '<p>Fais glisser une gemme vers sa voisine pour en aligner au moins trois. Seuls les échanges réussis coûtent un coup.</p><p>Une flèche tourne la grille pour un coup. Maintiens pour voir la chute, glisse hors du bouton pour annuler. En gravité pure, seules les flèches fonctionnent.</p><p>Quatre en ligne créent un rayon, cinq un prisme. Un T ou un L crée une bombe. Échange deux pouvoirs pour les combiner.</p><p>Les nouvelles gemmes entrent par le haut. Les murs et les cases gelées bloquent leur chute.</p>',
  )
  button('Retour', menu)
}
function settings() {
  if (busy || ghost) return
  panel('Réglages')
  const titles = {
    music: 'Musique',
    sfx: 'Bruitages',
    vibration: 'Vibrations',
    reduced: 'Mouvements réduits',
    fast: 'Cascades rapides',
    lite: 'Mode léger · 30 i/s',
  }
  for (const [key, name] of Object.entries(titles))
    button(
      name + ' · ' + (options[key] ? 'Oui' : 'Non'),
      () => {
        options[key] = !options[key]
        save(data)
        configure(options)
        settings()
      },
      options[key],
    )
  button('Fermer', close)
}
dialog.oncancel = (e) => {
  if (state.status !== 'play') {
    e.preventDefault()
    finish()
  }
}
$('#menu').onclick = menu
$('#settings').onclick = settings
document.addEventListener('pointerdown', () => configure(options), {
  once: true,
})
window.addEventListener('resize', () => {
  scene()
  draw()
})
await ready
scene()
draw()
if (state.status !== 'play') finish()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
