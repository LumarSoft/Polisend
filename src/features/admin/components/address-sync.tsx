'use client'

import { useLayoutEffect, type RefObject } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { panelHistory } from '../lib/panel-history'

/**
 * Keeps the panel's address and its steps back (lib/panel-history.ts) up with the browser, once for the whole panel.
 * `scroller` is the element that scrolls every screen: going back to a screen finds it where it was, and any other way
 * in starts at its top (Next only scrolls there when the new screen is out of sight, and stops under the top bar).
 */
export function AddressSync({ scroller }: { scroller: RefObject<HTMLElement | null> }) {
  const pathname = usePathname()
  const query = useSearchParams().toString()

  useLayoutEffect(() => panelHistory.start(), [])

  useLayoutEffect(() => {
    const element = scroller.current
    if (!element) return
    element.scrollTo({ top: panelHistory.takeScroll(pathname), behavior: 'instant' })
    const remember = () => panelHistory.scrolled(element.scrollTop)
    element.addEventListener('scroll', remember, { passive: true })
    return () => element.removeEventListener('scroll', remember)
  }, [pathname, scroller])

  useLayoutEffect(() => panelHistory.navigated(), [pathname, query])

  return null
}
