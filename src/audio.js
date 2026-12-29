// Stream the long bed. Short, responsive cues use Web Audio envelopes.
let context, bus, noise, bed
let music = false,
  sfx = false

function syncPlayback() {
  if (!context) return
  const active = !document.hidden
  if (active && (music || sfx)) {
    if (context.state !== 'running') context.resume().catch(() => {})
  } else if (context.state === 'running') {
    context.suspend().catch(() => {})
  }
  if (active && music) {
    if (bed.paused) bed.play().catch(() => {})
  } else bed.pause()
}

export function configure(options) {
  music = Boolean(options.music)
  sfx = Boolean(options.sfx)
  if (!context) {
    const AudioEngine = window.AudioContext || window.webkitAudioContext
    if (!AudioEngine || (!music && !sfx)) return
    context = new AudioEngine({ latencyHint: 'interactive' })
    bus = context.createGain()
    bus.connect(context.destination)
    bed = new Audio(new URL('../public/music.mp3', import.meta.url).href)
    bed.loop = true
    bed.volume = 0.26
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    document.addEventListener('visibilitychange', syncPlayback)
  }
  bus.gain.setTargetAtTime(sfx ? 0.72 : 0, context.currentTime, 0.006)
  syncPlayback()
}

function hit(start, from, to, duration, volume, grain = false, attack = 0.003) {
  const gain = context.createGain()
  gain.connect(bus)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  const source = grain
    ? context.createBufferSource()
    : context.createOscillator()
  let pitch = source
  if (grain) {
    source.buffer = noise
    pitch = context.createBiquadFilter()
    pitch.type = 'bandpass'
    source.connect(pitch)
  }
  pitch.frequency.setValueAtTime(from, start)
  pitch.frequency.exponentialRampToValueAtTime(to, start + duration * 0.73)
  pitch.connect(gain)
  source.start(start)
  source.stop(start + duration)
}

// Resonance of a struck crystal. Pitch climbs through D major pentatonic.
const pitches = [440, 494, 587, 659, 740, 880, 988, 1175, 1319, 1480]
function crystal(time, frequency, volume) {
  hit(time, frequency * 1.015, frequency, 0.44, volume)
  hit(time, frequency * 2.013, frequency * 2, 0.21, volume * 0.35)
  hit(time, frequency * 3.18, frequency * 3.17, 0.08, volume * 0.18)
}

export function sound(name, combo = 1) {
  if (!sfx || !context || document.hidden) return
  const t = context.currentTime
  switch (name) {
    case 'select':
      hit(t, 590, 890, 0.09, 0.09)
      break
    case 'swap':
      hit(t, 360, 640, 0.11, 0.09)
      hit(t + 0.04, 640, 330, 0.12, 0.08)
      break
    case 'fall':
      hit(t, 2300, 360, 0.25, 0.08, true, 0.045)
      break
    case 'land':
      hit(t, 370, 140, 0.1, 0.14)
      hit(t + 0.023, 1300, 750, 0.055, 0.04)
      break
    case 'turn':
      hit(t, 320, 1400, 0.38, 0.19, true, 0.12)
      for (const delay of [0, 0.065, 0.11, 0.15, 0.19, 0.24, 0.305]) {
        hit(t + delay, 690, 250, 0.046, 0.064)
        hit(t + delay, 4000, 500, 0.044, 0.085, true)
      }
      hit(t + 0.33, 210, 80, 0.17, 0.22)
      break
    case 'bomb':
      hit(t, 195, 40, 0.5, 0.34)
      hit(t, 2500, 120, 0.45, 0.29, true)
      break
    case 'pop': {
      const index = Math.max(0, Math.min(9, combo - 1))
      const pitch = pitches[index]
      hit(t, 420, 120, 0.15, 0.2)
      for (const delay of [0, 0.018, 0.027, 0.06]) {
        hit(t + delay, 5100, 1100, 0.075, 0.095, true)
      }
      crystal(t + 0.012, pitch, 0.135)
      if (combo > 1) crystal(t + 0.067, pitch * 1.5, 0.075)
      if (combo > 2) crystal(t + 0.12, pitch * 2, 0.055)
      break
    }
    case 'goal':
      crystal(t, 880, 0.085)
      crystal(t + 0.07, 1175, 0.085)
      break
    case 'win':
      pitches.slice(2, 8).forEach((f, i) => crystal(t + i * 0.088, f, 0.115))
      hit(t + 0.44, 294, 294, 1, 0.125, false, 0.03)
      break
    case 'lose':
      hit(t, 370, 294, 0.42, 0.11)
      hit(t + 0.16, 294, 220, 0.52, 0.095)
      break
  }
}
