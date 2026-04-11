import { SampleRing, TimestampRing } from './rings.js'

// Defaults tuned for face-api.js TinyFaceDetector + 68 landmarks.
// - EAR ~0.30 when open, dips below 0.20 during a blink.
// - At a 15 Hz detection rate a real blink covers >= 2 sub-threshold frames.
const DEFAULT_OPTIONS = {
  earThreshold: 0.22,
  consecFrames: 2,
  // 10 minutes of samples at 20 Hz worst-case.
  historyCapacity: 20 * 60 * 10,
  // Upper bound on stored blink events (enough for several hours at 20 BPM).
  blinkCapacity: 4096,
  // How often stats snapshots are published to React subscribers.
  // Detection still runs at its own (higher) rate; this just throttles
  // the rate at which the UI re-renders.
  tickIntervalMs: 200,
  // Window used for rolling BPM.
  bpmWindowMs: 60 * 1000,
}

/**
 * Domain object for a single blink-monitoring session.
 *
 * Deliberately framework-agnostic: `BlinkSession` owns all high-frequency
 * state and exposes a pull-based snapshot API that is consumed by React
 * through `useSyncExternalStore`. Detection frames call `ingestEAR` as
 * fast as they can produce samples, while a separate interval publishes
 * coalesced snapshots to React at `tickIntervalMs`. This keeps React's
 * render rate decoupled from the detection rate and gives us one clear
 * seam for future work (Web Worker offload, alternate models, etc.).
 */
export class BlinkSession {
  #options
  #samples
  #blinks
  #listeners = new Set()

  #running = false
  #runningSince = null
  #accumulatedRunningMs = 0

  #count = 0
  #currentEAR = 0
  #isEyeClosed = false
  #belowFrames = 0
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
    this.#tickHandle = setInterval(this.#tick, this.#options.tickIntervalMs)
    this.#publish()
  }

  pause = () => {
    if (!this.#running) return
    this.#accumulatedRunningMs += Date.now() - this.#runningSince
    this.#runningSince = null
    this.#running = false
    if (this.#tickHandle) {
      clearInterval(this.#tickHandle)
      this.#tickHandle = null
    }
    // One final publish so the UI reflects the exact paused state.
    this.#publish()
  }

  reset = () => {
    const wasRunning = this.#running
    if (wasRunning) this.pause()
    this.#samples.clear()
    this.#blinks.clear()
    this.#count = 0
    this.#currentEAR = 0
    this.#isEyeClosed = false
    this.#belowFrames = 0
    this.#samplesSinceTick = 0
    this.#accumulatedRunningMs = 0
    this.#historyVersion++
    if (wasRunning) this.start()
    else this.#publish()
  }

  dispose = () => {
    if (this.#tickHandle) clearInterval(this.#tickHandle)
    this.#tickHandle = null
    this.#listeners.clear()
  }

  isRunning = () => this.#running

  // --- Data ingestion ------------------------------------------------------

  /**
   * Called once per detection frame with the averaged EAR for both eyes.
   * Runs the blink state machine and appends to the sample ring. No
   * notification is fired here — React is updated on the throttled tick.
   */
  ingestEAR = (ear, timestamp = Date.now()) => {
    if (!this.#running) return
    this.#currentEAR = ear
    this.#samples.push(timestamp, ear)
    this.#samplesSinceTick++

    if (ear < this.#options.earThreshold) {
      this.#belowFrames++
      this.#isEyeClosed = true
    } else {
      if (this.#belowFrames >= this.#options.consecFrames) {
        this.#count++
        this.#blinks.push(timestamp)
      }
      this.#belowFrames = 0
      this.#isEyeClosed = false
    }
  }

  // --- React-facing snapshot API -------------------------------------------
  //
  // `useSyncExternalStore` requires `getSnapshot` to return referentially
  // stable values until a new notification arrives. Both slots below only
  // change inside #publish, so reads between ticks are stable.

  subscribe = (listener) => {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  getStatsSnapshot = () => this.#statsSnapshot

  getHistoryVersion = () => this.#historyVersion

  /**
   * Pull the most recent history window for charting. Returns fresh typed
   * arrays so the caller can hold the result without worrying about
   * concurrent writes from the detection loop.
   */
  readHistoryWindow = (windowMs = 60 * 1000) => {
    return this.#samples.readWindow(Date.now(), windowMs)
  }

  get earThreshold() {
    return this.#options.earThreshold
  }

  // --- Internal ------------------------------------------------------------

  #tick = () => {
    this.#publish()
  }

  #publish = () => {
    this.#statsSnapshot = this.#buildStatsSnapshot()
    if (this.#samplesSinceTick > 0) {
      this.#historyVersion++
      this.#samplesSinceTick = 0
    }
    // Snapshot listeners into an array to tolerate unsubscribes during
    // iteration.
    const listeners = Array.from(this.#listeners)
    for (let i = 0; i < listeners.length; i++) listeners[i]()
  }

  #buildStatsSnapshot = () => {
    const now = Date.now()
    const runningMs =
      this.#accumulatedRunningMs +
      (this.#runningSince ? now - this.#runningSince : 0)
    const bpm = this.#blinks.countInWindow(now, this.#options.bpmWindowMs)
    return Object.freeze({
      running: this.#running,
      count: this.#count,
      bpm,
      currentEAR: this.#currentEAR,
      isEyeClosed: this.#isEyeClosed,
      runningMs,
    })
  }
}
