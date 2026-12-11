import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BlinkSession } from './BlinkSession.js'

const FRAME_MS = 67 // ~15 Hz, the app's detection rate
const OPEN = 0.4
const CLOSED = 0.1

let session

// Feeds one EAR per frame, advancing the fake clock between frames.
function feed(ears) {
  for (const ear of ears) {
    vi.advanceTimersByTime(FRAME_MS)
    session.ingestEAR(ear, Date.now())
  }
}
const repeat = (value, n) => Array(n).fill(value)
const calibrate = () => feed(repeat(OPEN, 10))
const stats = () => {
  vi.advanceTimersByTime(200) // let a publish tick run
  return session.getStatsSnapshot()
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  session = new BlinkSession()
  session.start()
})

afterEach(() => {
  session.pause()
  vi.useRealTimers()
})

describe('calibration', () => {
  it('uses the median of the first samples as the baseline', () => {
    feed([0.38, 0.4, 0.42, 0.1, 0.39, 0.41, 0.4, 0.4, 0.37, 0.43])
    const s = stats()
    expect(s.calibrating).toBe(false)
    expect(s.baseline).toBeCloseTo(0.4)
    expect(s.threshold).toBeCloseTo(0.28)
  })

  it('does not count blinks before calibration completes', () => {
    feed([OPEN, CLOSED, OPEN, CLOSED, OPEN])
    expect(stats()).toMatchObject({ calibrating: true, count: 0 })
  })

  it('adapts the threshold to a user with narrower eyes', () => {
    feed(repeat(0.25, 10))
    // 0.16 would be "open" against a fixed 0.22 threshold for most people,
    // but is clearly closed relative to this user's 0.25 baseline.
    feed([0.16, 0.25])
    expect(stats().count).toBe(1)
  })
})

describe('blink counting', () => {
  beforeEach(calibrate)

  it('counts a single-frame blink', () => {
    feed([CLOSED, OPEN])
    expect(stats().count).toBe(1)
  })

  it('counts each separate blink', () => {
    feed([CLOSED, CLOSED, OPEN, OPEN, CLOSED, OPEN, OPEN, CLOSED, CLOSED, CLOSED, OPEN])
    const s = stats()
    expect(s.count).toBe(3)
    expect(s.bpm).toBe(3)
  })

  it('ignores a half-closed eye', () => {
    feed([0.3, 0.3, OPEN])
    expect(stats().count).toBe(0)
  })

  it('uses hysteresis so jitter around the threshold is one blink', () => {
    // close threshold 0.28, reopen threshold 0.32
    feed([0.27, 0.29, 0.27, 0.29, 0.27, OPEN])
    expect(stats().count).toBe(1)
  })

  it('treats a long closure as eyes shut, not a blink', () => {
    feed([...repeat(CLOSED, 20), OPEN]) // ~1.3 s
    expect(stats()).toMatchObject({ count: 0, longClosures: 1 })
  })

  it('reports the eye as closed while it is closed', () => {
    feed([CLOSED])
    expect(stats().isEyeClosed).toBe(true)
  })

  it('does not count a closure interrupted by losing the face', () => {
    feed([CLOSED])
    session.ingestNoFace()
    feed([OPEN])
    const s = stats()
    expect(s.count).toBe(0)
    expect(s.faceDetected).toBe(true)
  })

  it('drops blinks older than a minute from the rate', () => {
    feed([CLOSED, OPEN])
    vi.advanceTimersByTime(61_000)
    const s = stats()
    expect(s.count).toBe(1)
    expect(s.bpm).toBe(0)
  })
})

describe('lifecycle', () => {
  it('ignores samples while paused and freezes running time', () => {
    calibrate()
    session.pause()
    const pausedAt = session.getStatsSnapshot().runningMs
    feed([CLOSED, OPEN])
    vi.advanceTimersByTime(5000)
    const s = session.getStatsSnapshot()
    expect(s.count).toBe(0)
    expect(s.runningMs).toBe(pausedAt)
    expect(s.running).toBe(false)
  })

  it('resumes after pause (as React StrictMode does on remount)', () => {
    session.pause()
    session.start()
    calibrate()
    feed([CLOSED, OPEN])
    expect(stats().count).toBe(1)
  })

  it('reset clears counts but keeps the baseline', () => {
    calibrate()
    feed([CLOSED, OPEN])
    session.reset()
    const s = stats()
    expect(s.count).toBe(0)
    expect(s.calibrating).toBe(false)
    expect(session.readHistoryWindow().count).toBe(0)
  })

  it('recalibrate starts a new baseline', () => {
    calibrate()
    session.recalibrate()
    expect(stats().calibrating).toBe(true)
    feed(repeat(0.3, 10))
    expect(stats().baseline).toBeCloseTo(0.3)
  })

  it('publishes a new snapshot object only on ticks', () => {
    const listener = vi.fn()
    session.subscribe(listener)
    const before = session.getStatsSnapshot()
    session.ingestEAR(OPEN, Date.now())
    expect(session.getStatsSnapshot()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(session.getStatsSnapshot()).not.toBe(before)
  })

  it('bumps the history version only when samples arrived', () => {
    vi.advanceTimersByTime(200)
    const v = session.getHistoryVersion()
    vi.advanceTimersByTime(1000)
    expect(session.getHistoryVersion()).toBe(v)
    feed([OPEN])
    vi.advanceTimersByTime(200)
    expect(session.getHistoryVersion()).toBe(v + 1)
  })
})
