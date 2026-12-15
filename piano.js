const labels = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const shortcuts = 'awsedftgyhujkolp;'
const keyboard = document.querySelector('#keyboard')
const keys = []
const held = new Map()
let octave = 3
export function piano({ start, release }) {
  function setOctave(n) {
    stop()
    octave = Math.max(1, Math.min(6, n))
    document.querySelector('#oct').textContent = 'Oct ' + octave
    document.querySelector('#up').disabled = octave === 6
    document.querySelector('#down').disabled = octave === 1
    keys.forEach((key, i) => {
      const label = labels[i % 12] + (octave + Math.floor(i / 12))
      key.textContent = i % 12 === 0 ? label : ''
      key.title =
        label + (shortcuts[i] ? ' (' + shortcuts[i].toUpperCase() + ')' : '')
      key.setAttribute('aria-label', key.title)
    })
  }
  function down(id, key) {
    if (held.get(id) === key) return
    up(id)
    if (!key) return
    const index = keys.indexOf(key)
    const freq = 440 * 2 ** (((octave + 1) * 12 + index - 69) / 12)
    held.set(id, key)
    key.classList.add('pressed')
    start(id, freq)
  }
  function up(id) {
    const key = held.get(id)
    if (!key) return
    held.delete(id)
    if (![...held.values()].includes(key)) key.classList.remove('pressed')
    release(id)
  }
  function stop() {
    for (const id of held.keys()) up(id)
  }
  let white = 0
  for (let i = 0; i <= 24; i++) {
    const key = document.createElement('button')
    if (labels[i % 12].includes('♯')) {
      key.className = 'black'
      key.style.left = (100 * white) / 15 + '%'
    } else white++
    key.onpointerdown = (e) => {
      if (e.button !== 0) return
      key.setPointerCapture(e.pointerId)
      down(e.pointerId, key)
    }
    key.onpointermove = (e) => {
      if (!key.hasPointerCapture(e.pointerId)) return
      const hit = document.elementFromPoint(e.clientX, e.clientY)
      down(e.pointerId, keys.includes(hit) ? hit : null)
    }
    key.onlostpointercapture =
      key.onpointercancel =
      key.onpointerup =
        (e) => up(e.pointerId)
    key.onclick = (e) => {
      if (e.detail === 0) {
        down(key, key)
        setTimeout(() => up(key), 380)
      }
    }
    keys.push(key)
    keyboard.append(key)
  }
  document.querySelector('#down').onclick = () => setOctave(octave - 1)
  document.querySelector('#up').onclick = () => setOctave(octave + 1)
  setOctave(octave)
  addEventListener('keydown', (e) => {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.target.matches('input,select')
    )
      return
    const i = shortcuts.indexOf(e.key.toLowerCase())
    if (i >= 0) down(e.code, keys[i])
    if (e.key === '[') setOctave(octave - 1)
    if (e.key === ']') setOctave(octave + 1)
  })
  addEventListener('keyup', (e) => up(e.code))
  addEventListener('blur', stop)
  return stop
}
