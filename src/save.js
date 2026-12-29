const key = 'blast-v1'
export function load() {
  let data
  try {
    data = JSON.parse(localStorage.getItem(key))
  } catch {}
  return (
    data || {
      mode: 'campaign',
      unlocked: 1,
      records: {},
      score: 0,
      combo: 0,
      stage: 0,
      skin: null,
      options: {
        music: true,
        sfx: true,
        vibration: true,
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        fast: false,
        lite: false,
      },
    }
  )
}
export function save(data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    document.querySelector('footer').textContent =
      'Sauvegarde locale indisponible'
  }
}
export function record(d, s) {
  d.state = s
  d.score = Math.max(s.score, d.score)
  d.combo = Math.max(s.combo, d.combo)
  if (s.status === 'win') {
    if (d.mode === 'campaign') {
      d.unlocked = Math.min(20, Math.max(d.unlocked, s.level + 1))
      d.records[s.level] = Math.max(d.records[s.level] || 0, s.score)
    }
    if (d.mode === 'daily') d.daily = d.seed
    if (d.mode === 'endless') d.stage = Math.max(d.stage, s.level)
  }
  save(d)
}
