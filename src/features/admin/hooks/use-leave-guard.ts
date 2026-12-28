import { useEffect } from 'react'
import { useIsMutating } from '@tanstack/react-query'
import { isShownAtOnce } from '../lib/shown-at-once'

/** Asks before closing the tab while something already shown as sent or saved is still on its way. */
export function useLeaveGuard(): void {
  const waiting = useIsMutating({ predicate: isShownAtOnce }) > 0

  useEffect(() => {
    if (!waiting) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [waiting])
}
