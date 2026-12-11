// MediaPipe Face Landmarker wrapper.
//
// - The MediaPipe bundle and its WASM runtime are loaded lazily, so the
//   initial page load does not pay for them.
// - The WASM files are served from our own build output (Vite resolves the
//   `?url` imports below to hashed assets), so no CDN is needed for them.
// - The model is looked up in /models first (`npm run models` puts it
//   there); if it is missing, it is fetched from Google's model storage.
//   Only the model file is downloaded — camera frames never leave the page.

import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import { eyeMetrics } from './ear.js'

const LOCAL_MODEL = '/models/face_landmarker.task'
const REMOTE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'

// XNNPACK on CPU measured ~2x faster than the GPU delegate in our tests and
// avoids GPU-driver variance, so CPU is the default. GPU is still tried if
// CPU initialisation fails for some reason.
const DELEGATES = ['CPU', 'GPU']

let enginePromise = null

// Fetches the model once. A missing local file is usually answered with the
// SPA's index.html (status 200), so the content type is checked too.
async function fetchModel() {
  try {
    const res = await fetch(LOCAL_MODEL)
    const type = res.headers.get('content-type') ?? ''
    if (res.ok && !type.includes('text/html')) {
      return { buffer: new Uint8Array(await res.arrayBuffer()), source: 'local' }
    }
  } catch {
    // fall through to the remote copy
  }
  const res = await fetch(REMOTE_MODEL)
  if (!res.ok) throw new Error(`模型下载失败(HTTP ${res.status})`)
  return { buffer: new Uint8Array(await res.arrayBuffer()), source: 'remote' }
}

async function createLandmarker() {
  const [{ FaceLandmarker }, model] = await Promise.all([
    import('@mediapipe/tasks-vision'),
    fetchModel(),
  ])
  const fileset = { wasmLoaderPath, wasmBinaryPath }

  let lastError
  for (const delegate of DELEGATES) {
    try {
      const landmarker = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: model.buffer, delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
      })
      return { landmarker, modelSource: model.source, delegate }
    } catch (err) {
      lastError = err
    }
  }
  throw lastError
}

/**
 * Returns a process-wide engine. The promise is cached so React StrictMode's
 * double effects (or several components) never create two landmarkers.
 * A failed attempt is not cached, so the caller may retry.
 */
export function loadFaceEngine() {
  if (!enginePromise) {
    enginePromise = createLandmarker()
      .then(({ landmarker, modelSource, delegate }) => ({
        modelSource,
        delegate,
        /**
         * Runs one detection on the current video frame. Returns null when
         * no face is visible, otherwise the eye contours (in video pixels)
         * and the averaged EAR.
         */
        detect(video, timestamp) {
          const result = landmarker.detectForVideo(video, timestamp)
          const landmarks = result.faceLandmarks?.[0]
          if (!landmarks) return null
          return eyeMetrics(landmarks, video.videoWidth, video.videoHeight)
        },
      }))
      .catch((err) => {
        enginePromise = null
        throw err
      })
  }
  return enginePromise
}
