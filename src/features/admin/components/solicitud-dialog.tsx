'use client'

import { Modal } from '@mantine/core'
import type { SolicitudKind, SolicitudListItem } from '@/types/api/solicitudes'
import { useAssistantRecord } from '../context/assistant-context'
import { useLastPresent } from '../hooks/use-last-present'
import { RECORD_TOP, sharedTransition, useSharedDialog } from '../hooks/use-shared-dialog'
import { useWhileOpen } from '../hooks/use-while-open'
import { SolicitudDetailView } from './solicitud-detail'

interface SolicitudDialogProps {
  target: { kind: SolicitudKind; id: number } | null
  /** The solicitud as the list it opens from has it: the header shows it while the rest loads. */
  known?: SolicitudListItem
  onClose: () => void
}

/** Modal with the full solicitud detail, opened when a row is clicked. */
export function SolicitudDialog({ target, known, onClose }: Readonly<SolicitudDialogProps>) {
  // Closing takes a moment: the solicitud stays until the dialog is gone.
  const shown = useLastPresent(target)
  const shownKnown = useWhileOpen(known, target !== null)
  const { shared, surfaceRef, close } = useSharedDialog(target !== null, onClose)
  useAssistantRecord(target)

  return (
    <Modal.Root
      opened={target !== null}
      onClose={close}
      transitionProps={sharedTransition(shared)}
      yOffset={RECORD_TOP}
      size={672}
      classNames={{ content: 'relative flex max-h-[88vh] flex-col overflow-hidden' }}
    >
      <Modal.Overlay />
      <Modal.Content ref={surfaceRef} data-shared-surface="dialog">
        <Modal.Title className="sr-only">Solicitud de cotización</Modal.Title>
        <Modal.CloseButton className="absolute top-3 right-3 z-10" aria-label="Cerrar" />
        <Modal.Body p={0} className="flex min-h-0 flex-1 flex-col">
          {shown && (
            <SolicitudDetailView key={`${shown.kind}-${shown.id}`} target={shown} known={shownKnown} onClose={close} />
          )}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
