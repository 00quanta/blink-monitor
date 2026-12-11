import { describe, expect, it } from 'vitest'
import { eyeAspectRatio, eyeMetrics, LEFT_EYE, RIGHT_EYE } from './ear.js'

// A 6-point eye 40 px wide whose lids are `gap` px apart.
const eye = (gap) => [
  { x: 0, y: 0 },
  { x: 13, y: -gap / 2 },
  { x: 27, y: -gap / 2 },
  { x: 40, y: 0 },
  { x: 27, y: gap / 2 },
  { x: 13, y: gap / 2 },
]

describe('eyeAspectRatio', () => {
  it('is lid gap over eye width', () => {
    expect(eyeAspectRatio(eye(12))).toBeCloseTo(0.3)
    expect(eyeAspectRatio(eye(4))).toBeCloseTo(0.1)
  })

  it('returns 0 for degenerate input', () => {
    expect(eyeAspectRatio([])).toBe(0)
    expect(eyeAspectRatio(eye(0).map(() => ({ x: 1, y: 1 })))).toBe(0)
  })
})

describe('eyeMetrics', () => {
  it('scales normalised landmarks to pixels before computing EAR', () => {
    // Put the same pixel-space eye at both eye positions, then normalise
    // by a 640x480 frame the way MediaPipe does.
    const W = 640
    const H = 480
    const landmarks = []
    const place = (indices, ox) =>
      indices.forEach((idx, k) => {
        const p = eye(12)[k]
        landmarks[idx] = { x: (p.x + ox) / W, y: (p.y + 240) / H }
      })
    place(LEFT_EYE, 380)
    place(RIGHT_EYE, 220)

    const { ear, leftEye } = eyeMetrics(landmarks, W, H)
    expect(ear).toBeCloseTo(0.3)
    expect(leftEye[0]).toEqual({ x: 380, y: 240 })
    // Without rescaling a 4:3 frame would report 0.3 * (4/3) instead.
    expect(eyeAspectRatio(LEFT_EYE.map((i) => landmarks[i]))).toBeCloseTo(0.4)
  })
})
