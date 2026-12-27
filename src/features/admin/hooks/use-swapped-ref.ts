import { useCallback, type RefObject } from 'react'

/**
 * Keeps `ref` on the content that is there to stay while a `Crossfade` swaps two that share it (the box to write in,
 * what scrolls). Both are mounted for a moment: given the ref itself, the one leaving would empty it on its way out.
 */
export function useSwappedRef<T extends HTMLElement>(ref: RefObject<T | null>) {
  return useCallback(
    (node: T) => {
      ref.current = node
      return () => {
        if (ref.current === node) ref.current = null
      }
    },
    [ref],
  )
}
