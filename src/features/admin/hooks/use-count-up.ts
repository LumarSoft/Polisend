import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'framer-motion'

const DURATION = 0.7

/**
 * A number that counts from the one it showed to the new one (from zero the first time). With reduced motion it is
 * the number at once.
 */
export function useCountUp(target: number): number {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(0)
  const from = useRef(shown)

  useEffect(() => {
    if (reduced) return
    const controls = animate(from.current, target, {
      duration: DURATION,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: value => {
        from.current = value
        setShown(value)
      },
    })
    return () => controls.stop()
  }, [target, reduced])

  return reduced ? target : shown
}
