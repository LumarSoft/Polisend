'use client'

import { Modal } from '@mantine/core'
import type { SolicitudKind } from '@/types/api/solicitudes'
import { useAssistantRecord } from '../context/assistant-context'
import { useLastPresent } from '../hooks/use-last-present'
import { SolicitudDetailView } from './solicitud-detail'

interface SolicitudDialogProps {
  target: { kind: SolicitudKind; id: number } | null
  onClose: () => void
}

/** Modal with the full solicitud detail, opened when a row is clicked. */
export function SolicitudDialog({ target, onClose }: Readonly<SolicitudDialogProps>) {
  // Closing takes a moment: the solicitud stays until the dialog is gone.
  const shown = useLastPresent(target)
  useAssistantRecord(target)

  return (
    <Modal.Root
      opened={target !== null}
      onClose={onClose}
      centered
      size={672}
      classNames={{ content: 'relative flex max-h-[88vh] flex-col overflow-hidden' }}
    >
      <Modal.Overlay />
      <Modal.Content>
        <Modal.Title className="sr-only">Solicitud de cotización</Modal.Title>
        <Modal.CloseButton className="absolute top-3 right-3 z-10" aria-label="Cerrar" />
        <Modal.Body p={0} className="flex min-h-0 flex-1 flex-col">
          {shown && <SolicitudDetailView key={`${shown.kind}-${shown.id}`} target={shown} onClose={onClose} />}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
