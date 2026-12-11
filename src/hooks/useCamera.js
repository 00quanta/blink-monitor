import { useEffect, useRef, useState } from 'react'

const CONSTRAINTS = {
  audio: false,
  video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
}

const STARTING = { status: 'starting', error: null }

/**
 * Attaches the user's camera to `videoRef` while `enabled` is true and
 * releases it (stopping every track, so the camera light turns off) as soon
 * as `enabled` turns false or the component unmounts.
 *
 * Returns `status`: 'off' | 'starting' | 'live' | 'denied' | 'error'.
 */
export function useCamera(enabled) {
  const videoRef = useRef(null)
  const [state, setState] = useState(STARTING)

  useEffect(() => {
    if (!enabled) return
    // The <video> is rendered by a child, so it is attached before this runs.
    const video = videoRef.current
    let stream = null
    let cancelled = false

    Promise.resolve()
      .then(() => {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('此浏览器不支持摄像头访问(需要 HTTPS 或 localhost)')
        }
        return navigator.mediaDevices.getUserMedia(CONSTRAINTS)
      })
      .then((s) => {
        if (cancelled) {
          // Disabled while the permission prompt / device open was pending.
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        video.srcObject = s
        return video.play()
      })
      .then(() => {
        if (!cancelled) setState({ status: 'live', error: null })
      })
      .catch((err) => {
        if (cancelled) return
        const status = err?.name === 'NotAllowedError' ? 'denied' : 'error'
        setState({ status, error: err })
      })

    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
      video.srcObject = null
      setState(STARTING)
    }
  }, [enabled])

  return {
    videoRef,
    status: enabled ? state.status : 'off',
    error: enabled ? state.error : null,
  }
}
