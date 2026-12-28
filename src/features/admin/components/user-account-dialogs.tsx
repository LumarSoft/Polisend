'use client'

import { toast } from 'sonner'
import { Button, Group, Loader, Text } from '@mantine/core'
import type { NetworkUser } from '@/types/api/hierarchy'
import { useNetworkUserActions } from '../hooks/use-hierarchy'
import { useLastPresent } from '../hooks/use-last-present'
import { useRole } from '../hooks/use-role'
import { apiErrorMessage } from '../lib/api-error-message'
import { roleLabel } from '../lib/roles'
import { shownRole } from '../lib/network-users'
import { Modal } from './panel-modal'

interface TargetDialogProps {
  user: NetworkUser | null
  onClose: () => void
}

function who(user: NetworkUser | null) {
  return <span className="font-medium text-foreground">{user ? user.name || user.email : ''}</span>
}

/** "Eliminar": its own dialog (no window.confirm). Whoever deletes may restore it later (the Developer too). */
export function DeleteUserDialog({ user, onClose }: TargetDialogProps) {
  const { removeUser } = useNetworkUserActions()
  const { isDeveloper } = useRole()
  const deleting = removeUser.isPending
  const shown = useLastPresent(user)
  const deleteUser = (target: NetworkUser) =>
    removeUser.mutate(target.id, {
      onSuccess: () => {
        toast.success(`${target.name || target.email} eliminado`)
        onClose()
      },
      onError: error => toast.error(apiErrorMessage(error, 'No se pudo eliminar el usuario.')),
    })
  return (
    <Modal
      opened={!!user}
      onClose={() => !deleting && onClose()}
      closeOnClickOutside={!deleting}
      closeOnEscape={!deleting}
      withCloseButton={false}
      centered
      title={<Text fw={600}>¿Eliminar usuario?</Text>}
    >
      <Text size="sm" c="dimmed">
        {who(shown)} ({shown ? `${roleLabel(shownRole(shown))} de ${shown.principal.name}` : ''}) deja de entrar al
        panel en el acto. Si después lo volvés a dar de alta con el mismo correo, te vamos a ofrecer restaurarlo.
        {isDeveloper && ' Los SuperAdmin y los Owners de su principal reciben un aviso.'}
      </Text>
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={onClose} disabled={deleting}>
          Cancelar
        </Button>
        <Button
          color="red"
          disabled={deleting}
          leftSection={deleting ? <Loader size={14} color="currentColor" /> : undefined}
          onClick={() => {
            if (user) deleteUser(user)
          }}
        >
          {deleting ? 'Eliminando…' : 'Eliminar'}
        </Button>
      </Group>
    </Modal>
  )
}
