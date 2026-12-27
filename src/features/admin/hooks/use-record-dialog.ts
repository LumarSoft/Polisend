import { useAssistantPanel } from '../context/assistant-context'
import { useSharedDialog } from './use-shared-dialog'

/**
 * Where a record's dialog starts: what a centered one as tall as they can be (88vh) leaves above. Fixed, so its header is
 * where the name and the initials arrive also when the rest loads or another tab is longer.
 */
const TOP = '6vh'

/** The panel's own dialogs' layer, not Mantine's 200: the assistant's round button and side panel sit above the record. */
const LAYER = 50

/**
 * The dialog of a record (a client's file, a claim, a request): it opens out of its row (`useSharedDialog`) and the
 * assistant can open over it. `root` is for its `Modal.Root`, `surfaceRef` for its `Modal.Content`.
 */
export function useRecordDialog(opened: boolean, onClose: () => void) {
  const { shared, surfaceRef, close } = useSharedDialog(opened, onClose)
  const { open: assistantOpen } = useAssistantPanel()

  return {
    surfaceRef,
    close,
    root: {
      opened,
      onClose: close,
      transitionProps: shared ? { duration: 0 } : undefined,
      yOffset: TOP,
      zIndex: LAYER,
      // Escape reaches every open dialog: with the assistant on top, it closes only the assistant.
      closeOnEscape: !assistantOpen,
    },
  }
}
