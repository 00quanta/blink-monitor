import { useEffect, useState } from 'react'
import * as faceapi from 'face-api.js'

// Models are served from /public/models. Only the two nets we actually need
// for landmark-based blink detection are loaded to keep startup light.
const MODEL_URL = '/models'

let loadPromise = null

function loadAll() {
  if (!loadPromise) {
    loadPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    ])
  }
  return loadPromise
}

export function useFaceApiModels() {
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    loadAll()
      .then(() => {
        if (!cancelled) setStatus('ready')
      })
      .catch((err) => {
        if (cancelled) return
        // Reset the module-level promise so a retry (e.g. after the user
        // drops model files into public/models) can succeed.
        loadPromise = null
        setError(err)
        setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { status, error }
}
