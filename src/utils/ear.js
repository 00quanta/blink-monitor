// Eye Aspect Ratio (EAR) — Soukupova & Cech, 2016.
//
// For a 6-point eye landmark set ordered as
//   p1 (outer corner) - p2 - p3 - p4 (inner corner) - p5 - p6
// EAR = (||p2 - p6|| + ||p3 - p5||) / (2 * ||p1 - p4||)
//
// face-api.js returns 6 points per eye in exactly this order via
// landmarks.getLeftEye() / getRightEye().

function distance(a, b) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

export function eyeAspectRatio(eye) {
  if (!eye || eye.length !== 6) return 0
  const vertical = distance(eye[1], eye[5]) + distance(eye[2], eye[4])
  const horizontal = distance(eye[0], eye[3])
  if (horizontal === 0) return 0
  return vertical / (2 * horizontal)
}

export function averageEAR(leftEye, rightEye) {
  return (eyeAspectRatio(leftEye) + eyeAspectRatio(rightEye)) / 2
}
