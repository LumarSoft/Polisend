import { useEffect, useEffectEvent, useRef } from 'react'

/** Calls `onRise` when a count goes up while the panel is open. What was already there when it opened is not news. */
export function useRisingCount(count: number | undefined, onRise: () => void): void {
  const last = useRef<number | undefined>(undefined)
  const notify = useEffectEvent(onRise)
  useEffect(() => {
    if (count === undefined) return
    const before = last.current
    last.current = count
    if (before !== undefined && count > before) notify()
  }, [count])
}
