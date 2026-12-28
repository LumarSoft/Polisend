'use client'

import { Modal as MantineModal, type ModalProps, type ModalRootProps } from '@mantine/core'
import { useBackLayer } from '../hooks/use-back-layer'

/** What closes a dialog, less its look. */
type Closing = Pick<ModalRootProps, 'opened' | 'onClose' | 'closeOnEscape' | 'closeOnClickOutside'>

function useModalBack({ opened, onClose, closeOnEscape = true, closeOnClickOutside = true }: Closing): void {
  // Neither Escape nor a click outside closes it: something is being saved, or it waits for an answer.
  useBackLayer(opened, () => {
    if (closeOnEscape || closeOnClickOutside) onClose()
  })
}

function PanelModal(props: ModalProps) {
  useModalBack(props)
  return <MantineModal {...props} />
}

function PanelModalRoot(props: ModalRootProps) {
  useModalBack(props)
  return <MantineModal.Root {...props} />
}

/**
 * Mantine's Modal, for every dialog of the panel: the browser's Back closes it instead of leaving the screen. Only a
 * record's dialog uses Mantine's own, because its step is the one of the address (`useRecordDialog`).
 */
export const Modal = Object.assign(PanelModal, {
  Root: PanelModalRoot,
  Stack: MantineModal.Stack,
  Overlay: MantineModal.Overlay,
  Content: MantineModal.Content,
  Header: MantineModal.Header,
  Title: MantineModal.Title,
  CloseButton: MantineModal.CloseButton,
  Body: MantineModal.Body,
})
