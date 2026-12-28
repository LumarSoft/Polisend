'use client'

import type { ReactNode } from 'react'
import { Button, Group, Text } from '@mantine/core'
import { useWhileOpen } from '../hooks/use-while-open'
import { Modal } from './panel-modal'

interface ConfirmActionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  confirmLabel: string
  /** A destructive act (delete, demote) gets the red button. */
  destructive?: boolean
  pending?: boolean
  /** Runs the act; the caller closes the dialog when it is done. */
  onConfirm: () => void
}

/** The network screens' confirmation before an act with consequences (delete a zone, demote an Owner, move a principal). */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  children,
  confirmLabel,
  destructive = false,
  pending = false,
  onConfirm,
}: ConfirmActionDialogProps) {
  const shownTitle = useWhileOpen(title, open)
  const shownChildren = useWhileOpen(children, open)
  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      // Like the alert dialog it replaces: a click outside does not close it, Esc does while nothing is running.
      closeOnClickOutside={false}
      closeOnEscape={!pending}
      withCloseButton={false}
      centered
      title={<Text fw={600}>{shownTitle}</Text>}
    >
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">{shownChildren}</div>
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={() => onOpenChange(false)} disabled={pending}>
          Cancelar
        </Button>
        {/* Stays open until the act answers: the caller closes it on success. */}
        <Button color={destructive ? 'red' : undefined} loading={pending} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </Group>
    </Modal>
  )
}
