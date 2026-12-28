import { useSyncExternalStore } from 'react'

/** The greeting stops on its own: the first moment of January 11, 2027 in Argentina. */
const ENDS_AT = Date.parse('2027-01-11T00:00:00-03:00')
/** Per browser and not per account, like the novedades: several people share one account. */
const SEEN_KEY = 'panel-new-year-2027-seen'

const listeners = new Set<() => void>()
/** Keeps it closed on this visit even when the browser cannot save it. */
let dismissed = false

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // Closing it in one tab closes it in the others.
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

function isPending(): boolean {
  if (dismissed || Date.now() >= ENDS_AT) return false
  try {
    return localStorage.getItem(SEEN_KEY) === null
  } catch {
    // Storage blocked: better not to show it than to show it on every visit.
    return false
  }
}

function close(): void {
  dismissed = true
  try {
    localStorage.setItem(SEEN_KEY, '1')
  } catch {
    // Not saved: `dismissed` covers this visit.
  }
  listeners.forEach(listener => listener())
}

/** The New Year greeting: whether it is on screen, and how to close it for good. */
export function useNewYearGreeting(): { open: boolean; close: () => void } {
  const open = useSyncExternalStore(subscribe, isPending, () => false)
  return { open, close }
}
