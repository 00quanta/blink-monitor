import { describe, expect, it } from 'vitest'
import { SampleRing, TimestampRing } from './rings.js'

describe('SampleRing', () => {
  it('returns samples in the window in chronological order', () => {
    const ring = new SampleRing(10)
    for (let t = 0; t < 5; t++) ring.push(t * 1000, t / 10)
    const { times, ears, count } = ring.readWindow(4000, 2000)
    expect(count).toBe(3)
    expect(Array.from(times)).toEqual([2000, 3000, 4000])
    expect(Array.from(ears)).toEqual([0.2, 0.3, 0.4].map(Math.fround))
  })

  it('overwrites the oldest samples once full', () => {
    const ring = new SampleRing(3)
    for (let t = 1; t <= 5; t++) ring.push(t, t)
    const { times } = ring.readWindow(5, 100)
    expect(Array.from(times)).toEqual([3, 4, 5])
  })

  it('is empty after clear', () => {
    const ring = new SampleRing(3)
    ring.push(1, 1)
    ring.clear()
    expect(ring.readWindow(1, 100).count).toBe(0)
  })
})

describe('TimestampRing', () => {
  it('counts events inside the window', () => {
    const ring = new TimestampRing(8)
    ;[1000, 5000, 9000, 10000].forEach((t) => ring.push(t))
    expect(ring.countInWindow(10000, 5000)).toBe(3)
    expect(ring.countInWindow(10000, 500)).toBe(1)
  })

  it('wraps around without miscounting', () => {
    const ring = new TimestampRing(2)
    ;[1, 2, 3].forEach((t) => ring.push(t))
    expect(ring.countInWindow(3, 100)).toBe(2)
  })
})
