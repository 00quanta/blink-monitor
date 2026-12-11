// Eye Aspect Ratio (EAR) — Soukupova & Cech, 2016.
//
// For a 6-point eye contour ordered as
//   p1 (corner) - p2 - p3 (upper lid) - p4 (other corner) - p5 - p6 (lower lid)
// EAR = (||p2 - p6|| + ||p3 - p5||) / (2 * ||p1 - p4||)
//
// Open eyes sit around 0.3–0.4; a closed eye drops towards 0.1.

// MediaPipe Face Mesh (478-point) indices in p1..p6 order. "Left" / "right"
// are from the subject's point of view, matching MediaPipe's convention.
export const LEFT_EYE = [362, 385, 387, 263, 373, 380]
export const RIGHT_EYE = [33, 160, 158, 133, 153, 144]

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function eyeAspectRatio(eye) {
  if (!eye || eye.length !== 6) return 0
  const horizontal = distance(eye[0], eye[3])
  if (horizontal === 0) return 0
  const vertical = distance(eye[1], eye[5]) + distance(eye[2], eye[4])
  return vertical / (2 * horizontal)
}

/**
 * Extracts both eye contours from a MediaPipe landmark list and computes
 * their EAR. MediaPipe landmarks are normalised to [0, 1] independently on
 * each axis, so they are scaled back to pixels first — otherwise a 4:3
 * frame would squash every vertical distance and bias EAR downwards.
 */
export function eyeMetrics(landmarks, width, height) {
  const pick = (indices) =>
    indices.map((i) => ({ x: landmarks[i].x * width, y: landmarks[i].y * height }))
  const leftEye = pick(LEFT_EYE)
  const rightEye = pick(RIGHT_EYE)
  const leftEAR = eyeAspectRatio(leftEye)
  const rightEAR = eyeAspectRatio(rightEye)
  return { leftEye, rightEye, ear: (leftEAR + rightEAR) / 2 }
}
