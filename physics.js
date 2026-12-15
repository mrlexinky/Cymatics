// Kirchhoff–Love disc, SI units. The rigid rim fixes w and ∂w/∂r.
// See A.W. Leissa, NASA SP-160, section 2.1 and table 2.1.
export const plate = {
  radius: 0.2,
  thickness: 0.0005,
  young: 69e9,
  density: 2700,
  poisson: 0.33,
  damping: 0.008,
  driveRadius: 0.56,
  driveAngle: -0.37,
}
const {
  radius,
  thickness,
  young,
  density,
  poisson,
  damping,
  driveRadius,
  driveAngle,
} = plate
const D = (young * thickness ** 3) / (12 * (1 - poisson ** 2))
export const hzScale =
  Math.sqrt(D / (density * thickness)) / (2 * Math.PI * radius ** 2)

// Integer-order J via Miller's backward recurrence, normalized by
// J0 + 2(J2 + J4 + ...) = 1. Rescale to protect small arguments.
function J(m, x) {
  if (!x) return m === 0 ? 1 : 0
  let next = 0,
    current = 1,
    sum = 0,
    value = 0
  for (let k = Math.max(m + 24, Math.ceil(x) + 40); k > 0; k--) {
    if (k === m) value = current
    if (!(k % 2)) sum += 2 * current
    const prev = ((2 * k) / x) * current - next
    next = current
    current = prev
    if (Math.abs(current) > 1e100) {
      current *= 1e-100
      next *= 1e-100
      sum *= 1e-100
      value *= 1e-100
    }
  }
  return (m === 0 ? current : value) / (current + sum)
}
// Positive series for the modified Bessel function.
function I(m, x) {
  let term = 1
  for (let i = 1; i <= m; i++) term *= x / (2 * i)
  let sum = term
  for (let i = 1; i < 100; i++) {
    term *= (x * x) / (4 * i * (i + m))
    sum += term
    if (term <= sum * 1e-16) break
  }
  return sum
}
function characteristic(m, x) {
  return J(m + 1, x) + (J(m, x) * I(m + 1, x)) / I(m, x)
}
function makeMode(m, n, k) {
  const ratio = J(m, k) / I(m, k)
  const radial = (r) => J(m, k * r) - ratio * I(m, k * r)
  // Area-mean squared mode shape. A point force excites the cosine
  // combination of the degenerate pair aligned with the force location.
  const profile = new Float64Array(513)
  let mass = 0
  for (let i = 0; i <= 512; i++) {
    const r = i / 512
    profile[i] = radial(r)
    mass += r * profile[i] ** 2
  }
  mass *= (m === 0 ? 2 : 1) / 512
  const coupling = radial(driveRadius) / Math.sqrt(mass)
  for (let i = 0; i <= 512; i++) profile[i] /= Math.sqrt(mass)
  return { m, n, k, hz: k * k * hzScale, radial, profile, coupling }
}
function spectrum(limit) {
  const modes = []
  const max = Math.sqrt(limit / hzScale)
  for (let m = 0; m < max; m++) {
    let n = 0,
      sign = 1
    for (let x = m + 0.5; x <= max + 0.5; x += 0.5) {
      if (characteristic(m, x) * sign > 0) continue
      let lo = x - 0.5,
        hi = x
      for (let j = 0; j < 40; j++) {
        const mid = (lo + hi) / 2
        if (characteristic(m, mid) * sign > 0) lo = mid
        else hi = mid
      }
      const k = (lo + hi) / 2
      if (k <= max) modes.push(makeMode(m, n++, k))
      sign = -sign
    }
  }
  return modes.sort((a, b) => a.hz - b.hz)
}
export const modes = spectrum(6600)

// Steady-state complex acceleration per unit harmonic force, up to
// a common plate mass factor. Retain phase within each frequency.
export function response(hz) {
  return modes.map((mode) => {
    const ratio = mode.hz / hz
    const a = ratio * ratio - 1,
      b = 2 * damping * ratio
    const scale = -mode.coupling / (a * a + b * b)
    return { mode, re: a * scale, im: -b * scale }
  })
}

export const G = 209,
  center = 104,
  pixels = 102
const cells = G * G
const index = new Uint16Array(cells),
  fraction = new Float32Array(cells)
const angles = new Float32Array(cells)
for (let i = 0; i < cells; i++) {
  const x = (i % G) - center,
    z = Math.floor(i / G) - center
  const r = Math.min(512, (Math.hypot(x, z) * 512) / pixels)
  index[i] = Math.min(511, Math.floor(r))
  fraction[i] = r - index[i]
  angles[i] = Math.atan2(z, x) - driveAngle
}
const angular = new Map()
function cosines(m) {
  if (!angular.has(m))
    angular.set(
      m,
      angles.map((a) => Math.cos(m * a)),
    )
  return angular.get(m)
}

// Sum radial profiles of the same angular order before sampling the grid.
const groups = Array.from(
  { length: 1 + Math.max(...modes.map((v) => v.m)) },
  (_, m) => ({
    m,
    re: new Float64Array(513),
    im: new Float64Array(513),
  }),
)
const real = new Float32Array(cells),
  imag = new Float32Array(cells)
function addTone(field, hz, weight) {
  for (const g of groups) {
    g.re.fill(0)
    g.im.fill(0)
  }
  for (const { mode, re, im } of response(hz)) {
    const g = groups[mode.m]
    for (let j = 0; j <= 512; j++) {
      g.re[j] += re * mode.profile[j]
      g.im[j] += im * mode.profile[j]
    }
  }
  real.fill(0)
  imag.fill(0)
  for (const { m, re, im } of groups) {
    const cos = cosines(m)
    for (let j = 0; j < cells; j++) {
      const i = index[j],
        t = fraction[j]
      real[j] += cos[j] * (re[i] + t * (re[i + 1] - re[i]))
      imag[j] += cos[j] * (im[i] + t * (im[i + 1] - im[i]))
    }
  }
  for (let i = 0; i < cells; i++)
    field[i] += weight * (real[i] ** 2 + imag[i] ** 2)
}

// Distinct frequencies contribute independent mean squares. Display
// normalization preserves spatial minima and limits grain velocities.
export function solve(tones, field = new Float32Array(cells)) {
  field.fill(0)
  for (const hz of tones) addTone(field, hz, 0.5 / tones.length)
  let total = 0
  for (const x of field) total += x
  const rms = Math.sqrt(total / (Math.PI * pixels * pixels))
  for (let i = 0; i < cells; i++) field[i] = Math.sqrt(field[i]) / (rms || 1)
  return { field, rms }
}
