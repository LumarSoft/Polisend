import { useCallback, useState } from 'react'
import { closeShared, landShared, sharedOrigin, type SharedOrigin } from '../lib/shared-element'

/**
 * A dialog that can open out of what was touched (`openShared`). When it does, `shared` is true until it closes and the
 * browser draws its way in and out, so its own animation has to be off; opened on its own it animates as always.
 *
 * `backTo` is for an origin that is not on screen while the dialog is open (the assistant's button).
 */
export function useSharedDialog(opened: boolean, onClose: () => void, backTo?: () => Element | null) {
  const [seen, setSeen] = useState<{ opened: boolean; from: SharedOrigin | null }>({ opened: false, from: null })
  if (seen.opened !== opened) setSeen({ opened, from: opened ? sharedOrigin() : seen.from })

  const [surface, setSurface] = useState<HTMLElement | null>(null)
  const surfaceRef = useCallback((node: HTMLElement | null) => {
    setSurface(node)
    if (node) landShared(node)
  }, [])

  const { from } = seen
  const close = () => {
    if (from) closeShared(surface, from, onClose, backTo)
    else onClose()
  }

  return { shared: from !== null, surfaceRef, close }
}

/**
 * Where a record's dialog starts (`yOffset`): what a centered one as tall as they can be (88vh) leaves above. Fixed, so
 * its header is where the name and the initials arrive also when the rest loads or another tab is longer.
 */
export const RECORD_TOP = '6vh'

/** Mantine's `transitionProps` for a dialog of `useSharedDialog`. */
export const sharedTransition = (shared: boolean) => (shared ? { duration: 0 } : undefined)
