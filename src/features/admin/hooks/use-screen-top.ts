import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * For the element that scrolls every screen: a new screen starts at its top. Next scrolls there only when the new
 * screen is out of sight, and then stops with its title under the sticky top bar.
 */
export function useScreenTop(pathname: string): RefObject<HTMLElement | null> {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = 0
  }, [pathname])
  return ref
}
