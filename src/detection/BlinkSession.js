import { SampleRing, TimestampRing } from './rings.js'

const DEFAULT_OPTIONS = {
  // Samples used to establish the user's open-eye EAR baseline. Blink
  // detection starts once calibration is done; the median makes it robust
  // to a blink or two during calibration.
  calibrationSamples: 10,
  // Eye counts as closed below baseline * closeRatio and as open again
  // above baseline * openRatio. The gap (hysteresis) prevents a noisy EAR
  // hovering around one threshold from producing several blinks.
  closeRatio: 0.7,
  openRatio: 0.8,
  // How fast the baseline follows the open-eye EAR (EMA weight per sample).
  // Handles slow drift: posture, distance to camera, lighting.
  baselineAlpha: 0.02,
  // A closure longer than this is not a blink (eyes shut, looking down).
  maxBlinkMs: 800,
  // 10 minutes of samples at 20 Hz.
  historyCapacity: 20 * 60 * 10,
  // Enough blink events for several hours at a normal blink rate.
  blinkCapacity: 4096,
  // How often stats are published to React. Detection runs at its own rate;
  // this only bounds how often the UI re-renders.
  tickIntervalMs: 200,
  bpmWindowMs: 60 * 1000,
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * Framework-agnostic state for one monitoring session.
 *
 * Detection frames feed it via `ingestEAR` / `ingestNoFace` as fast as they
 * are produced; a timer publishes coalesced, frozen snapshots at
 * `tickIntervalMs`, which React consumes through `useSyncExternalStore`.
 */
export class BlinkSession {
  #options
  #samples
  #blinks
  #listeners = new Set()

  #running = false
  #runningSince = null
  #accumulatedRunningMs = 0

  #calibration = []
  #baseline = null
  #eyeClosed = false
  #closedSince = 0
  #faceDetected = false
  #currentEAR = 0
  #count = 0
  #longClosures = 0
  #samplesSinceTick = 0

  #statsSnapshot
  #historyVersion = 0
  #tickHandle = null

  constructor(options = {}) {
    this.#options = { ...DEFAULT_OPTIONS, ...options }
    this.#samples = new SampleRing(this.#options.historyCapacity)
    this.#blinks = new TimestampRing(this.#options.blinkCapacity)
    this.#statsSnapshot = this.#buildStatsSnapshot()
  }

  // --- Lifecycle -----------------------------------------------------------

  start = () => {
    if (this.#running) return
    this.#running = true
    this.#runningSince = Date.now()
    this.#tickHandle = setInterval(this.#publish, this.#options.tickIntervalMs)
    this.#publish()
  }

  pause = () => {
    if (!this.#running) return
    this.#accumulatedRunningMs += Date.now() - this.#runningSince
    this.#runningSince = null
    this.#running = false
    clearInterval(this.#tickHandle)
    this.#tickHandle = null
    // A closure in progress cannot be completed while paused.
    this.#eyeClosed = false
    this.#faceDetected = false
    this.#publish()
  }

  /** Clears counts and history. Keeps the calibrated baseline. */
  reset = () => {
    const wasRunning = this.#running
    if (wasRunning) this.pause()
    this.#samples.clear()
    this.#blinks.clear()
    this.#count = 0
    this.#longClosures = 0
    this.#currentEAR = 0
    this.#samplesSinceTick = 0
    this.#accumulatedRunningMs = 0
    this.#historyVersion++
    if (wasRunning) this.start()
    else this.#publish()
  }

  /** Forgets the baseline so the next samples re-calibrate. */
  recalibrate = () => {
    this.#calibration = []
    this.#baseline = null
    this.#eyeClosed = false
    this.#publish()
  }

  isRunning = () => this.#running

  // --- Data ingestion (hot path: no allocation, no notification) ----------

  ingestEAR = (ear, timestamp = Date.now()) => {
    if (!this.#running) return
    this.#faceDetected = true
    this.#currentEAR = ear
    this.#samples.push(timestamp, ear)
    this.#samplesSinceTick++

    if (this.#baseline === null) {
      this.#calibration.push(ear)
      if (this.#calibration.length >= this.#options.calibrationSamples) {
        this.#baseline = median(this.#calibration)
        this.#calibration = []
      }
      return
    }

    const { closeRatio, openRatio, baselineAlpha, maxBlinkMs } = this.#options
    if (!this.#eyeClosed) {
      if (ear < this.#baseline * closeRatio) {
        this.#eyeClosed = true
        this.#closedSince = timestamp
      } else if (ear > this.#baseline * openRatio) {
        // Only clearly-open frames update the baseline, so half-closed or
        // squinting frames do not drag it down.
        this.#baseline += baselineAlpha * (ear - this.#baseline)
      }
    } else if (ear > this.#baseline * openRatio) {
      this.#eyeClosed = false
      if (timestamp - this.#closedSince <= maxBlinkMs) {
        this.#count++
        this.#blinks.push(timestamp)
      } else {
        this.#longClosures++
      }
    }
  }

  /** Called for frames where no face was found. */
  ingestNoFace = () => {
    if (!this.#running) return
    this.#faceDetected = false
    // Losing the face mid-closure (e.g. turning away) is not a blink.
    this.#eyeClosed = false
  }

  // --- React-facing snapshot API -------------------------------------------
  // Both getters return values that only change inside #publish, which is
  // what useSyncExternalStore requires.

  subscribe = (listener) => {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  getStatsSnapshot = () => this.#statsSnapshot

  getHistoryVersion = () => this.#historyVersion

  /** Recent samples for charting, as freshly allocated typed arrays. */
  readHistoryWindow = (windowMs = 60 * 1000) =>
    this.#samples.readWindow(Date.now(), windowMs)

  // --- Internal ------------------------------------------------------------

  #publish = () => {
    this.#statsSnapshot = this.#buildStatsSnapshot()
    if (this.#samplesSinceTick > 0) {
      this.#historyVersion++
      this.#samplesSinceTick = 0
    }
    for (const listener of Array.from(this.#listeners)) listener()
  }

  #buildStatsSnapshot() {
    const now = Date.now()
    const baseline = this.#baseline
    return Object.freeze({
      running: this.#running,
      count: this.#count,
      longClosures: this.#longClosures,
      bpm: this.#blinks.countInWindow(now, this.#options.bpmWindowMs),
      currentEAR: this.#currentEAR,
      isEyeClosed: this.#eyeClosed,
      faceDetected: this.#faceDetected,
      calibrating: baseline === null,
      baseline,
      threshold: baseline === null ? null : baseline * this.#options.closeRatio,
      runningMs:
        this.#accumulatedRunningMs +
        (this.#runningSince ? now - this.#runningSince : 0),
    })
  }
}
