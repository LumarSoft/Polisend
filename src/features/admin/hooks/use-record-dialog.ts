import { useAssistantPanel } from '../context/assistant-context'
import { useIsPhone } from './use-is-phone'
import { useSharedDialog } from './use-shared-dialog'

/**
 * Where a record's dialog starts: what a centered one as tall as they can be (88vh) leaves above. Fixed, so its header is
 * where the name and the initials arrive also when the rest loads or another tab is longer.
 */
const TOP = '6vh'

/** The panel's own dialogs' layer, not Mantine's 200: the assistant's round button and side panel sit above the record. */
const LAYER = 50

/** The X in the corner of a record's dialog (`Modal.CloseButton`): the same place, and a finger's size on a phone. */
export const RECORD_CLOSE = 'absolute top-3 right-3 z-10 touch:top-1.5 touch:right-1 touch:size-[44px]!'

/**
 * The dialog of a record (a client's file, a claim, a request): it opens out of its row (`useSharedDialog`) and the
 * assistant can open over it. The address names the record (`useAddressRecord`), so Back closes it. `root` is for its
 * `Modal.Root`, `surfaceRef` for its `Modal.Content`, `height` for what lays out the inside. On a phone it takes the
 * whole screen: there the record scrolls whole, not a strip under its header.
 */
export function useRecordDialog(opened: boolean, onClose: () => void) {
  const { shared, surfaceRef, close } = useSharedDialog(opened, onClose, { ownStep: false })
  const { open: assistantOpen } = useAssistantPanel()
  const phone = useIsPhone()

  return {
    phone,
    surfaceRef,
    close,
    height: phone ? 'h-dvh pb-[env(safe-area-inset-bottom)]' : 'max-h-[88vh]',
    root: {
      opened,
      onClose: close,
      transitionProps: shared ? { duration: 0 } : undefined,
      fullScreen: phone,
      yOffset: TOP,
      zIndex: LAYER,
      // Escape reaches every open dialog: with the assistant on top, it closes only the assistant.
      closeOnEscape: !assistantOpen,
    },
  }
}
