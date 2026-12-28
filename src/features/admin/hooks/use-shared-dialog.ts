import { useCallback, useState } from 'react'
import { closeShared, landShared, sharedOrigin, type SharedOrigin } from '../lib/shared-element'
import { useBackLayer } from './use-back-layer'

/**
 * A dialog that can open out of what was touched (`openShared`). When it does, `shared` is true until it closes and the
 * browser draws its way in and out, so its own animation has to be off; opened on its own it animates as always. For a
 * record's dialog, `useRecordDialog`.
 *
 * `backTo` is for an origin that is not on screen while the dialog is open (the assistant's button). The browser's Back
 * closes it too: `ownStep` is useBackLayer's.
 */
export function useSharedDialog(
  opened: boolean,
  onClose: () => void,
  { backTo, ownStep }: { backTo?: () => Element | null; ownStep?: boolean } = {},
) {
  const [seen, setSeen] = useState<{ opened: boolean; from: SharedOrigin | null }>({ opened: false, from: null })
  if (seen.opened !== opened) setSeen({ opened, from: opened ? sharedOrigin() : seen.from })

  const [surface, setSurface] = useState<HTMLElement | null>(null)
  const surfaceRef = useCallback((node: HTMLElement | null) => {
    setSurface(node)
    if (node) landShared(node)
  }, [])

  const { from } = seen
  const close = (): void | Promise<void> => {
    if (from) return closeShared(surface, from, onClose, backTo)
    onClose()
  }

  useBackLayer(opened, close, { ownStep })

  return { shared: from !== null, surfaceRef, close }
}
