import { modes } from './physics.js?v=20f9ffc'
import { piano } from './piano.js?v=20f9ffc'
import { draw, light, reset, resize, scatter } from './plate.js?v=20f9ffc'
const $ = (id) => document.getElementById(id)
const icons = {
  stop: 'M5 5h14v14H5z',
  mute: 'M11 4 5 9H2v6h3l6 5z M16 10l5 5m0-5-5 5',
  volume: 'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 5q7 7 0 14',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  settings:
    'M3 7h3m4 0h11M3 17h11m4 0h3 M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  play: 'M7 4v16l12-8z',
  up: 'M6 15l6-6 6 6',
  music: 'M9 17V5l11-2v12M9 17a3 3 0 1 1-3-3h3M20 15a3 3 0 1 1-3-3h3',
  screen: 'M2 4h20v13H2zM12 17v4m-5 0h10',
  mic: 'M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4',
  file: 'M5 2h9l5 5v15H5zM14 2v6h5M9 15l2-3 2 5 2-3',
}
function icon(el, key, title) {
  el.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    icons[key] +
    '"/></svg>'
  if (title) el.title = title
  if (el.title) el.setAttribute('aria-label', el.title)
}
document.querySelectorAll('[data-icon]').forEach((el) => {
  const t = el.textContent
  icon(el, el.dataset.icon)
  el.append(t)
})
for (let i = 0; i < 5; i++)
  $('logo').innerHTML +=
    '<ellipse cx="' +
    (12 + i * 4) +
    '" cy="17" rx="8" ry="15" transform="rotate(23 ' +
    (12 + i * 4) +
    ' 17)"/>'
$('sky').onchange = () => {
  document.body.dataset.background = $('sky').value
  const [a, b] = [
    [
      [255, 185, 132],
      [157, 160, 244],
    ],
    [
      [142, 195, 247],
      [118, 141, 232],
    ],
    [
      [255, 196, 111],
      [107, 220, 212],
    ],
  ][$('sky').selectedIndex]
  light(a, b)
}
$('sky').onchange()
let timer
function toast(msg) {
  clearTimeout(timer)
  $('toast').textContent = msg
  $('toast').hidden = false
  timer = setTimeout(() => ($('toast').hidden = true), 4400)
}
function menu(id) {
  for (const [panel, btn] of [
    ['sources', 'source'],
    ['settings', 'tune'],
    ['tuner', 'reading'],
  ]) {
    const open = id === panel && $(panel).hidden
    $(panel).hidden = !open
    $(btn).setAttribute('aria-expanded', open)
  }
}
$('source').onclick = () => menu('sources')
$('tune').onclick = () => menu('settings')
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('section,#source,#tune,#reading')) menu()
})
$('scatter').onclick = () => {
  scatter()
  menu()
}
$('reset').onclick = () => {
  reset()
  menu()
}
function focusView(on) {
  document.body.classList.toggle('focus', on)
  icon(
    $('full'),
    on ? 'shrink' : 'expand',
    on ? 'Exit full screen' : 'Full screen',
  )
  resize()
}
$('full').onclick = () => {
  const on = !document.body.classList.contains('focus')
  focusView(on)
  if (on) document.documentElement.requestFullscreen?.().catch(() => {})
  else if (document.fullscreenElement) document.exitFullscreen()
}
document.onfullscreenchange = () => focusView(!!document.fullscreenElement)
document.onkeydown = (e) => {
  if (e.key === 'Escape') {
    menu()
    focusView(false)
  }
}
let ctx,
  out,
  analyser,
  bins,
  stream,
  audio,
  source,
  mode = 'demo',
  playing = true,
  muted = true
let voices = [],
  nextNote = 0,
  note = 0,
  explicitMute = false,
  room
function init() {
  if (!ctx) {
    ctx = new AudioContext()
    analyser = ctx.createAnalyser()
    analyser.maxDecibels = 0
    analyser.fftSize = 4096
    analyser.smoothingTimeConstant = 0.72
    bins = new Uint8Array(analyser.frequencyBinCount)
    out = ctx.createGain()
    out.gain.value = 0
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    out.connect(limiter).connect(ctx.destination)
    // Short stereo tail for piano notes. The calibration tone stays dry.
    room = ctx.createConvolver()
    const impulse = ctx.createBuffer(
      2,
      Math.floor(ctx.sampleRate * 1.8),
      ctx.sampleRate,
    )
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c)
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
    }
    room.buffer = impulse
    const wet = ctx.createGain()
    wet.gain.value = 0.27
    room.connect(wet).connect(out)
  }
  ctx.resume().catch(() => toast('Tap sound to enable audio.'))
}
function tone(ratio, vol, detune = 0) {
  const osc = ctx.createOscillator(),
    gain = ctx.createGain()
  osc.frequency.value = +$('hz').value * ratio
  osc.detune.value = detune
  gain.gain.value = vol
  osc.connect(gain).connect(out)
  osc.start()
  voices.push({ osc, ratio, gain: gain.gain })
  return gain.gain
}
function demo() {
  if (voices.length) return
  tone(0.25, 0.08)
  tone(0.5, 0.052, -4)
  tone(0.5, 0.04, 4)
  tone(0.75, 0.035)
  tone(1, 0.025)
  for (const ratio of [1.5, 2, 2.5, 3]) tone(ratio, 0)
  nextNote = 0
}
function sync() {
  $('play').textContent = playing ? 'Pause' : 'Resume'
  const live = mode === 'desktop' || mode === 'mic'
  if (live) icon($('sound'), 'stop', 'Stop capture')
  else icon($('sound'), muted ? 'mute' : 'volume', muted ? 'Unmute' : 'Mute')
  if (out)
    out.gain.setTargetAtTime(playing && !muted ? 1 : 0, ctx.currentTime, 0.045)
  if (audio) {
    if (playing)
      audio.play().catch(() => {
        if (mode === 'file') {
          toast('Could not play this file. Try an MP3.')
          select('demo')
        }
      })
    else audio.pause()
  }
  $('name').textContent = {
    desktop: 'System',
    mic: 'Mic',
    demo: 'Audio',
    file: 'File',
  }[mode]
  document
    .querySelectorAll('[data-mode]')
    .forEach((b) => b.classList.toggle('active', b.dataset.mode === mode))
  $('tone').textContent =
    mode === 'demo' && !muted && voices.length === 1 ? 'Mute tone' : 'Play tone'
}
$('sound').onclick = () => {
  if (stream) {
    muted = true
    select('demo')
    return
  }
  init()
  muted = !muted
  explicitMute = muted
  if (mode === 'demo' && !notes.size && !muted) demo()
  sync()
}
$('play').onclick = () => {
  playing = !playing
  if (playing && ctx) init()
  sync()
}
function cleanup() {
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  source?.disconnect()
  source = null
  if (audio) {
    audio.pause()
    URL.revokeObjectURL(audio.src)
    audio = null
  }
  for (const v of voices) v.osc.stop()
  voices = []
}
let generation = 0,
  demoHz = 432
async function select(key, file, quiet = true) {
  menu()
  const token = ++generation
  let capture
  try {
    init()
    if (key === 'desktop')
      capture = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor' },
        audio: { suppressLocalAudioPlayback: false },
        systemAudio: 'include',
        selfBrowserSurface: 'exclude',
      })
    if (key === 'mic')
      capture = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
    if (token !== generation) {
      capture?.getTracks().forEach((t) => t.stop())
      return
    }
    if (capture && !capture.getAudioTracks().length) {
      capture.getTracks().forEach((t) => t.stop())
      return toast(
        'No audio shared. Select Entire Screen with system audio enabled, or share a music tab with audio.',
      )
    }
    stopKeys()
    chord = []
    if (mode === 'demo') demoHz = +$('hz').value
    cleanup()
    hold = 0
    mode = key
    playing = true
    if (capture) {
      stream = capture
      source = ctx.createMediaStreamSource(stream)
      source.connect(analyser)
      for (const track of stream.getTracks())
        track.onended = () => {
          if (stream === capture) {
            muted = true
            select('demo')
            toast('Capture ended')
          }
        }
    } else if (file) {
      audio = new Audio(URL.createObjectURL(file))
      audio.loop = true
      source = ctx.createMediaElementSource(audio)
      source.connect(analyser)
      source.connect(out)
      muted = false
      explicitMute = false
    } else {
      $('hz').value = demoHz
      demo()
      muted = quiet
      if (!quiet) explicitMute = false
    }
    sync()
  } catch (e) {
    capture?.getTracks().forEach((t) => t.stop())
    toast(
      'Audio unavailable. Check browser permissions or choose an audio file.',
    )
  }
}
if (!navigator.mediaDevices?.getDisplayMedia) {
  document.querySelector('[data-mode=desktop]').remove()
  $('help').textContent =
    'For music on this device, open an audio file or use the microphone for nearby sound.'
}
$('file').onchange = (e) => {
  const f = e.target.files[0]
  if (f) select('file', f)
  e.target.value = ''
}
document
  .querySelectorAll('[data-mode]')
  .forEach(
    (btn) =>
      (btn.onclick = () =>
        btn.dataset.mode === 'file'
          ? $('file').click()
          : select(btn.dataset.mode, null, false)),
  )
sync()
let prev = performance.now(),
  hz = 432,
  energy = 1,
  peak = 432,
  hold = 0
let attack = 0,
  chord = []
const notes = new Map()
function setFrequency(f) {
  $('hz').value = f
  hz = peak = demoHz = +$('hz').value
  $('number').value = hz
  $('reading').textContent = Math.round(hz) + ' Hz'
}
function manual() {
  generation++
  if (mode !== 'demo') {
    cleanup()
    mode = 'demo'
    muted = true
  }
  playing = true
}
function tune(value) {
  stopKeys()
  manual()
  chord = []
  attack = 0.55
  setFrequency(value)
  if (!muted && !voices.length) {
    init()
    tone(1, 0.11)
  }
  sync()
}
const resonances = modes
  .filter((m) => m.hz <= 4200)
  .map((m) => +m.hz.toFixed(2))
$('prevMode').onclick = () =>
  tune(resonances.findLast((f) => f < hz) ?? resonances[0])
$('nextMode').onclick = () =>
  tune(resonances.find((f) => f > hz) ?? resonances.at(-1))
$('reading').onclick = () => {
  menu('tuner')
  $('number').value = +$('hz').value
}
$('hz').oninput = (e) => tune(e.target.value)
$('number').onchange = (e) => tune(e.target.value || hz)
$('higher').onclick = () => tune(hz + 1)
$('lower').onclick = () => tune(hz - 1)
$('tone').onclick = () => {
  if (mode === 'demo' && voices.length === 1 && !muted) {
    muted = true
    sync()
    return
  }
  init()
  manual()
  for (const v of voices) v.osc.stop()
  voices = []
  explicitMute = false
  muted = false
  tune($('number').value)
}
function retune() {
  const held = [...notes.values()]
  if (!held.length) return
  setFrequency(held.at(-1).freq)
  chord = [...new Set(held.map((n) => n.freq))].sort((a, b) => a - b)
}
const stopKeys = piano({
  start(id, freq) {
    init()
    manual()
    for (const v of voices) v.osc.stop()
    voices = []
    muted = explicitMute
    const t = ctx.currentTime
    const bank = []
    for (const [partial, strength] of [
      [1, 0.116],
      [2, 0.04],
      [3, 0.018],
      [4.01, 0.008],
    ]) {
      const osc = ctx.createOscillator(),
        amp = ctx.createGain()
      osc.frequency.value = partial * freq
      amp.gain.setValueAtTime(0, t)
      amp.gain.linearRampToValueAtTime(strength, t + 0.012)
      amp.gain.setTargetAtTime(strength * 0.18, t + 0.02, 0.44 / partial)
      osc.connect(amp).connect(out)
      amp.connect(room)
      osc.start()
      bank.push({ osc, amp })
    }
    notes.set(id, { freq, bank })
    attack = 1
    retune()
    sync()
  },
  release(id) {
    const note = notes.get(id)
    if (!note) return
    const t = ctx.currentTime
    for (const { osc, amp } of note.bank) {
      const level = amp.gain.value
      amp.gain.cancelScheduledValues(t)
      amp.gain.setValueAtTime(level, t)
      amp.gain.setTargetAtTime(0, t, 0.19)
      osc.onended = () => amp.disconnect()
      osc.stop(t + 1.2)
    }
    notes.delete(id)
    retune()
  },
})
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - prev) / 1000)
  prev = now
  if (playing) {
    attack *= Math.exp(-dt * 4)
    if (mode === 'demo') {
      hz = +$('hz').value
      peak = hz
      energy = 0.85 + attack * 1.13
      for (const v of voices)
        if (v.target !== hz) {
          v.target = hz
          v.osc.frequency.setTargetAtTime(hz * v.ratio, ctx.currentTime, 0.04)
        }
      if (voices.length > 5 && !muted && ctx.currentTime > nextNote) {
        const t = ctx.currentTime,
          g = voices[5 + [0, 1, 3, 1, 2, 0, 1, 2][note++ % 8]].gain
        g.setTargetAtTime(0.033, t, 0.13)
        g.setTargetAtTime(0, t + 0.33, 1.25)
        nextNote = t + 2.6
      }
    } else {
      analyser.getByteFrequencyData(bins)
      const unit = ctx.sampleRate / analyser.fftSize
      let best = 0,
        sum = 0,
        index = 0
      for (
        let i = Math.ceil(55 / unit);
        i < Math.min(bins.length, 6000 / unit);
        i++
      ) {
        sum += bins[i] * bins[i]
        if (bins[i] > best) {
          best = bins[i]
          index = i
        }
      }
      energy = Math.min(1.85, Math.sqrt(sum) / 900 + best / 330)
      attack = Math.max(attack, Math.min(1, energy * 0.53))
      hold -= dt
      if (hold <= 0 && best > 35) {
        // Estimate the spectral peak between neighbouring FFT bins.
        const left = bins[index - 1],
          right = bins[index + 1]
        const shift =
          (0.5 * (right - left)) / Math.max(1, 2 * best - left - right)
        peak = Math.round(unit * (index + shift))
        hold = 0.26
      }
      hz = Math.min(4200, peak)
      $('hz').value = hz
    }
    $('reading').textContent = energy > 0.05 ? Math.round(peak) + ' Hz' : '— Hz'
  }
  draw(
    playing ? dt : 0,
    chord.length ? chord : [hz],
    playing ? (energy * $('force').value) / 100 : 0,
    +$('amount').value,
    $('orbit').checked,
    attack,
  )
}
requestAnimationFrame(frame)
