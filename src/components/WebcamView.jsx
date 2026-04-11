import { useEffect, useRef } from 'react'
import Webcam from 'react-webcam'
import * as faceapi from 'face-api.js'
import { averageEAR } from '../utils/ear.js'

const VIDEO_CONSTRAINTS = {
  width: 640,
  height: 480,
  facingMode: 'user',
}

/**
 * Renders the webcam feed with a landmark overlay and drives blink detection.
 * On every animation frame it:
 *   1. runs face-api single-face detection with 68 landmarks,
 *   2. draws the eye landmarks onto the overlay canvas,
 *   3. computes the averaged EAR and pushes it through `onSample`.
 *
 * Detection is paused whenever `running` is false or when models are not ready.
 */
export default function WebcamView({ running, modelsReady, onSample }) {
  const webcamRef = useRef(null)
  const canvasRef = useRef(null)
  const rafRef = useRef(null)
  const onSampleRef = useRef(onSample)

  useEffect(() => {
    onSampleRef.current = onSample
  }, [onSample])

  useEffect(() => {
    if (!running || !modelsReady) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      // Clear overlay when paused.
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
      return
    }

    const options = new faceapi.TinyFaceDetectorOptions({
      inputSize: 224,
      scoreThreshold: 0.5,
    })

    let cancelled = false

    const loop = async () => {
      if (cancelled) return
      const video = webcamRef.current?.video
      const canvas = canvasRef.current
      if (
        video &&
        video.readyState === 4 &&
        canvas &&
        video.videoWidth > 0
      ) {
        // Sync canvas to current video dimensions.
        if (
          canvas.width !== video.videoWidth ||
          canvas.height !== video.videoHeight
        ) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
        }

        try {
          const result = await faceapi
            .detectSingleFace(video, options)
            .withFaceLandmarks()

          const ctx = canvas.getContext('2d')
          ctx.clearRect(0, 0, canvas.width, canvas.height)

          if (result) {
            const leftEye = result.landmarks.getLeftEye()
            const rightEye = result.landmarks.getRightEye()
            const ear = averageEAR(leftEye, rightEye)
            onSampleRef.current?.(ear)
            drawEye(ctx, leftEye)
            drawEye(ctx, rightEye)
          }
        } catch (err) {
          // Detection can throw transiently if the video element is torn
          // down mid-frame. Log and keep the loop alive.
          console.error('face-api detection error', err)
        }
      }

      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => {
      cancelled = true
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [running, modelsReady])

  return (
    <div className="relative w-full max-w-[640px] aspect-[4/3] bg-base-300 rounded-box overflow-hidden shadow">
      <Webcam
        ref={webcamRef}
        audio={false}
        mirrored
        videoConstraints={VIDEO_CONSTRAINTS}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none scale-x-[-1]"
      />
      {!modelsReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-base-100/70 text-base-content text-sm">
          正在加载人脸识别模型…
        </div>
      )}
    </div>
  )
}

function drawEye(ctx, eye) {
  ctx.strokeStyle = '#22c55e'
  ctx.lineWidth = 2
  ctx.beginPath()
  eye.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y)
    else ctx.lineTo(p.x, p.y)
  })
  ctx.closePath()
  ctx.stroke()
}
