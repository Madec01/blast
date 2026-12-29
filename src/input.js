import { cellAt } from './render.js'
export function bind({ get, play, show, draw, select }) {
  const stage = document.querySelector('#stage')
  let drag, press, timer
  stage.onpointerdown = (e) => {
    const s = get()
    if (!s || !e.isPrimary || press || s.pure || e.button) return
    const a = cellAt(s, e.clientX, e.clientY)
    if (!s.cells[a]?.gem) return
    drag = { a, x: e.clientX, y: e.clientY, id: e.pointerId }
    stage.setPointerCapture(e.pointerId)
    select(a)
  }
  stage.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const s = get()
    if (!s) {
      drag = null
      return
    }
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y
    if (Math.max(Math.abs(x), Math.abs(y)) < stage.clientWidth * 0.04) return
    const a = drag.a
    drag = null
    play({
      a,
      b: a + (Math.abs(x) > Math.abs(y) ? Math.sign(x) : Math.sign(y) * s.w),
    })
  }
  stage.onpointerup = stage.onpointercancel = () => {
    drag = null
  }
  for (const dir of [-1, 1]) {
    const btn = document.querySelector(dir === 1 ? '#right' : '#left')
    btn.oncontextmenu = (e) => e.preventDefault()
    btn.onpointerdown = (e) => {
      if (!get() || !e.isPrimary || drag || press || e.button) return
      press = btn
      btn.setPointerCapture(e.pointerId)
      timer = setTimeout(() => show(dir), 250)
    }
    btn.onpointerup = btn.onpointercancel = (e) => {
      if (press !== btn || !e.isPrimary) return
      clearTimeout(timer)
      press = null
      draw()
      if (
        e.type === 'pointerup' &&
        btn.contains(document.elementFromPoint(e.clientX, e.clientY))
      )
        play({ dir })
    }
    btn.onclick = (e) => {
      if (!e.detail && get()) play({ dir })
    }
  }
}
