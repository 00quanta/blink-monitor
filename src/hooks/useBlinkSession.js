import { useEffect, useState, useSyncExternalStore } from 'react'
import { BlinkSession } from '../detection/BlinkSession.js'

/**
 * Owns one BlinkSession for the lifetime of the component. On unmount the
 * session is paused (stopping its timer) rather than disposed: React
 * StrictMode unmounts and re-mounts effects in development, and a paused
 * session can simply be started again.
 */
export function useBlinkSession() {
  const [session] = useState(() => new BlinkSession())
  useEffect(() => {
    // Dev-only handle for debugging and end-to-end checks.
    if (import.meta.env.DEV) window.__blinkSession = session
    return () => session.pause()
  }, [session])
  return session
}

/** Throttled stats snapshot; re-renders at most once per session tick. */
export function useBlinkStats(session) {
  return useSyncExternalStore(session.subscribe, session.getStatsSnapshot)
}

/** Bumps whenever the sample history has new data to show. */
export function useHistoryVersion(session) {
  return useSyncExternalStore(session.subscribe, session.getHistoryVersion)
}
