import { useEffect, useRef } from 'react'

// 15 Hz catches every blink (a blink lasts 100–400 ms, i.e. at least one
// frame at a 67 ms period) while leaving most of the main thread free. The
// loop is a self-pacing setTimeout chain: the next detection is scheduled
// only after the previous one returned, so slow devices degrade gracefully
// instead of queueing work.
const TARGET_INTERVAL_MS = 1000 / 15

/**
 * Camera preview with an eye-contour overlay. While `active`, runs the face
 * engine on the video at ~15 Hz and feeds the session. Nothing in the loop
 * touches React state.
 */
export default function WebcamView({ videoRef, engine, session, active, overlay }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!active || !engine) return
    let cancelled = false
    let timeoutId = null
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')

    const loop = () => {
      if (cancelled) return
      const started = performance.now()
      const video = videoRef.current

      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        try {
          const eyes = engine.detect(video, started)
          if (eyes) {
            session.ingestEAR(eyes.ear)
            drawEye(ctx, eyes.leftEye)
            drawEye(ctx, eyes.rightEye)
          } else {
            session.ingestNoFace()
          }
        } catch (err) {
          // A frame can fail transiently (e.g. video resized mid-frame).
          console.error('face detection error', err)
        }
      }

      const elapsed = performance.now() - started
      timeoutId = setTimeout(loop, Math.max(0, TARGET_INTERVAL_MS - elapsed))
    }
    loop()

    return () => {
      cancelled = true
      clearTimeout(timeoutId)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active, engine, session, videoRef])

  return (
    <div className="relative w-full max-w-[640px] aspect-[4/3] bg-base-300 rounded-box overflow-hidden shadow">
      <video
        ref={videoRef}
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover -scale-x-100"
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none -scale-x-100"
      />
      {overlay && (
        <div className="absolute inset-0 flex items-center justify-center bg-base-100/75 text-base-content text-sm text-center p-6">
          {overlay}
        </div>
      )}
    </div>
  )
}

function drawEye(ctx, eye) {
  ctx.strokeStyle = '#22c55e'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(eye[0].x, eye[0].y)
  for (let i = 1; i < eye.length; i++) ctx.lineTo(eye[i].x, eye[i].y)
  ctx.closePath()
  ctx.stroke()
}
