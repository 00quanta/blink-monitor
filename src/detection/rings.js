// Fixed-capacity ring buffers backed by typed arrays.
//
// Sample history and blink events are mutated on every detection frame.
// Using plain arrays means an O(n) spread on every frame and a steady
// stream of garbage for the GC; typed-array rings let us push in O(1)
// with zero allocation in the hot path.

/**
 * Stores a stream of (timestamp, EAR) samples for the EAR line chart.
 * `times` is Float64 so it can hold epoch millis without loss.
 */
export class SampleRing {
  constructor(capacity) {
    this.capacity = capacity
    this.times = new Float64Array(capacity)
    this.ears = new Float32Array(capacity)
    this.head = 0 // next write index
    this.size = 0
  }

  push(t, ear) {
    this.times[this.head] = t
    this.ears[this.head] = ear
    this.head = (this.head + 1) % this.capacity
    if (this.size < this.capacity) this.size++
  }

  clear() {
    this.head = 0
    this.size = 0
  }

  /**
   * Returns samples whose timestamp is within the last `windowMs`, in
   * chronological order. Allocates fresh typed arrays sized exactly to
   * the returned window so the caller can safely hold the result.
   */
  readWindow(now, windowMs) {
    const cutoff = now - windowMs
    const start = (this.head - this.size + this.capacity) % this.capacity

    // Samples are written in strictly increasing time order, so we can
    // skip from the oldest end until we hit the window.
    let skip = 0
    for (; skip < this.size; skip++) {
      const idx = (start + skip) % this.capacity
      if (this.times[idx] >= cutoff) break
    }

    const count = this.size - skip
    const outT = new Float64Array(count)
    const outE = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const idx = (start + skip + i) % this.capacity
      outT[i] = this.times[idx]
      outE[i] = this.ears[idx]
    }
    return { times: outT, ears: outE, count }
  }
}

/**
 * Stores blink event timestamps for rolling BPM computation. We only
 * need counts within a window so no additional payload is stored.
 */
export class TimestampRing {
  constructor(capacity) {
    this.capacity = capacity
    this.times = new Float64Array(capacity)
    this.head = 0
    this.size = 0
  }

  push(t) {
    this.times[this.head] = t
    this.head = (this.head + 1) % this.capacity
    if (this.size < this.capacity) this.size++
  }

  clear() {
    this.head = 0
    this.size = 0
  }

  countInWindow(now, windowMs) {
    const cutoff = now - windowMs
    const start = (this.head - this.size + this.capacity) % this.capacity
    let count = 0
    for (let i = 0; i < this.size; i++) {
      const idx = (start + i) % this.capacity
      if (this.times[idx] >= cutoff) count++
    }
    return count
  }
}
