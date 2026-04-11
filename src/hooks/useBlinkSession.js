import { useEffect, useState, useSyncExternalStore } from 'react'
import { BlinkSession } from '../detection/BlinkSession.js'

/**
 * Owns a single long-lived BlinkSession instance. The session is deliberately
 * created outside React state so it survives StrictMode double-invocation,
 * and is disposed on unmount.
 */
export function useBlinkSession() {
  const [session] = useState(() => new BlinkSession())
  useEffect(() => {
    return () => session.dispose()
  }, [session])
  return session
}

/**
 * Subscribes a component to the throttled stats snapshot. Components using
 * this hook re-render at most once per tick interval (~5 Hz) regardless of
 * how fast the detection loop is producing samples.
 */
export function useBlinkStats(session) {
  return useSyncExternalStore(session.subscribe, session.getStatsSnapshot)
}

/**
 * Returns a monotonically increasing version number that bumps whenever the
 * sample history has new data to show. Charts can memoise on this value to
 * avoid rebuilding datasets when nothing has changed.
 */
export function useHistoryVersion(session) {
  return useSyncExternalStore(session.subscribe, session.getHistoryVersion)
}
