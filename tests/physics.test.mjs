import { test } from 'node:test'
import assert from 'node:assert/strict'
import { modes, solve, center, G, pixels } from '../physics.js'

test('Leissa table 2.1, first five clamped plate eigenvalues', () => {
  const expected = [10.22, 21.26, 34.88, 39.77, 51.03]
  for (const [i, v] of expected.entries())
    assert.ok(Math.abs(modes[i].k ** 2 - v) < 0.005)
})

test('Leissa table 2.2, interior nodal circles of the first radial overtones', () => {
  for (const [n, radii] of [
    [1, [0.379]],
    [2, [0.255, 0.583]],
  ]) {
    const { profile } = modes.find((mode) => mode.m === 0 && mode.n === n)
    const roots = []
    for (let i = 1; i < profile.length - 1; i++) {
      if (profile[i] * profile[i - 1] < 0)
        roots.push(
          (i - profile[i] / (profile[i] - profile[i - 1])) /
            (profile.length - 1),
        )
    }
    assert.equal(roots.length, radii.length)
    roots.forEach((r, i) => assert.ok(Math.abs(r - radii[i]) < 0.0005))
  }
})

test('every retained mode satisfies both clamped boundary conditions', () => {
  const h = 1e-6
  for (const { radial: r } of modes) {
    assert.ok(Math.abs(r(1)) < 1e-12)
    assert.ok(
      Math.abs((3 * r(1) - 4 * r(1 - h) + r(1 - 2 * h)) / (2 * h)) < 1e-7,
    )
  }
})

test('forced response peaks near the fundamental and vanishes at the rim', () => {
  const { field, rms } = solve([modes[0].hz])
  assert.ok(rms > 5 * solve([40]).rms)
  assert.ok(field[center * G + center + pixels] < 1e-10)
  assert.ok(field[center * G + center] > 1)
})
test('same held tone gives the same acceleration map after retuning', () => {
  const first = solve([432])
  solve([261.63, 329.63, 392])
  assert.deepEqual(first, solve([432]))
})
test('chord combines the mean squares of independent drives', () => {
  const a = solve([261.63]),
    b = solve([392]),
    both = solve([261.63, 392])
  for (let i = 0; i < both.field.length; i++) {
    const expected =
      Math.hypot(a.field[i] * a.rms, b.field[i] * b.rms) / Math.SQRT2
    assert.ok(Math.abs(both.rms * both.field[i] - expected) < 1e-4)
  }
})
