import { useCallback, useEffect, useRef, useState } from 'react'

// Default thresholds. EAR typically sits around 0.30 when eyes are open and
// drops below ~0.20 during a blink. We require a short run of sub-threshold
// frames to avoid counting jitter as a blink.
const DEFAULT_EAR_THRESHOLD = 0.22
const DEFAULT_CONSEC_FRAMES = 2

/**
 * State machine for turning a stream of EAR samples into blink events.
 *
 * - `record(ear)` is called once per detection frame with the averaged EAR.
 * - A blink is counted when EAR crosses back above the threshold after
 *   staying below it for at least `consecFrames` frames.
 * - `reset()` clears all accumulated state.
 */
export function useBlinkDetector({
  earThreshold = DEFAULT_EAR_THRESHOLD,
  consecFrames = DEFAULT_CONSEC_FRAMES,
} = {}) {
  const [blinkCount, setBlinkCount] = useState(0)
  const [currentEAR, setCurrentEAR] = useState(0)
  const [isEyeClosed, setIsEyeClosed] = useState(false)
  const [startedAt, setStartedAt] = useState(null)
  // Samples of { t: epoch ms, ear } used by charts / bpm calculations.
  const [history, setHistory] = useState([])
  // Timestamps (ms) of detected blink events, used to compute rolling BPM.
  const [blinkTimestamps, setBlinkTimestamps] = useState([])

  const belowFramesRef = useRef(0)

  const record = useCallback(
    (ear) => {
      const now = Date.now()
      setStartedAt((prev) => prev ?? now)
      setCurrentEAR(ear)
      setHistory((prev) => {
        const next = [...prev, { t: now, ear }]
        // Keep at most the last 10 minutes of samples to bound memory.
        const cutoff = now - 10 * 60 * 1000
        while (next.length && next[0].t < cutoff) next.shift()
        return next
      })

      if (ear < earThreshold) {
        belowFramesRef.current += 1
        setIsEyeClosed(true)
      } else {
        if (belowFramesRef.current >= consecFrames) {
          setBlinkCount((c) => c + 1)
          setBlinkTimestamps((prev) => [...prev, now])
        }
        belowFramesRef.current = 0
        setIsEyeClosed(false)
      }
    },
    [earThreshold, consecFrames]
  )

  const reset = useCallback(() => {
    setBlinkCount(0)
    setCurrentEAR(0)
    setIsEyeClosed(false)
    setHistory([])
    setBlinkTimestamps([])
    setStartedAt(null)
    belowFramesRef.current = 0
  }, [])

  // Rolling blinks-per-minute over the last 60 seconds. Updated from an
  // interval callback (not synchronously during render).
  const [bpm, setBpm] = useState(0)
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now()
      const windowMs = 60 * 1000
      const recent = blinkTimestamps.filter((t) => now - t <= windowMs)
      setBpm(recent.length)
    }, 1000)
    return () => clearInterval(id)
  }, [blinkTimestamps])

  return {
    record,
    reset,
    blinkCount,
    currentEAR,
    isEyeClosed,
    history,
    blinkTimestamps,
    bpm,
    startedAt,
  }
}
