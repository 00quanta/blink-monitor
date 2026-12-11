import { useCallback, useEffect, useState } from 'react'
import { loadFaceEngine } from '../detection/faceEngine.js'

/**
 * Loads the face landmark engine once. Returns { status, engine, error, retry }
 * where status is 'loading' | 'ready' | 'error'.
 */
export function useFaceEngine() {
  const [state, setState] = useState({ status: 'loading', engine: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    loadFaceEngine().then(
      (engine) => {
        if (!cancelled) setState({ status: 'ready', engine, error: null })
      },
      (error) => {
        if (!cancelled) setState({ status: 'error', engine: null, error })
      }
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading', engine: null, error: null })
    setAttempt((a) => a + 1)
  }, [])

  return { ...state, retry }
}
