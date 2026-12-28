'use client'

import { ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Button, Group, Text } from '@mantine/core'
import {
  useAccountAccess,
  type AccountAccessAction,
  type AccountAccessScope,
  type AccountAccessTarget,
} from '../hooks/use-account-access'
import { useRole } from '../hooks/use-role'
import { useWhileOpen } from '../hooks/use-while-open'
import { apiErrorMessage } from '../lib/api-error-message'
import { Modal } from './panel-modal'

interface AccountAccessDialogProps {
  scope: AccountAccessScope
  action: AccountAccessAction
  /** The account; null = closed. */
  account: AccountAccessTarget | null
  onClose: () => void
}

const TITLES: Record<AccountAccessAction, string> = {
  'password-setup': 'Mandar enlace para elegir contraseña',
  'reset-two-factor': 'Reiniciar verificación en dos pasos',
}

function whoOf(account: AccountAccessTarget): string {
  return account.name?.trim() || account.email
}

/**
 * The confirmation of «Mandar enlace para elegir contraseña» and «Reiniciar verificación en dos pasos», for the rows of
 * Usuarios (`scope="network"`) and Owners y zonas (`scope="owner"`). Usage:
 *
 *   const [target, setTarget] = useState<{ action: AccountAccessAction; account: AccountAccessTarget } | null>(null)
 *   <AccountAccessDialog scope="network" action={target?.action ?? 'password-setup'} account={target?.account ?? null}
 *     onClose={() => setTarget(null)} />
 *
 * Offer «Reiniciar…» only for an account with `twoFactorEnabled` and never for one's own account (that is Mi cuenta).
 * Whoever manages the account may: its SuperAdmin, its Owner and the Developer (Owners: only the Developer).
 */
export function AccountAccessDialog({ scope, action, account, onClose }: AccountAccessDialogProps) {
  const mutation = useAccountAccess(scope, action)
  const { isDeveloper } = useRole()
  // What the platform does to an account is mailed to the principals concerned (contract addendum, "Notices", and the
  // decision of 17/11 for the accounts of a principal).
  const notice =
    scope === 'owner'
      ? ' Los principales que ve reciben un aviso.'
      : isDeveloper
        ? ' Los SuperAdmin y los Owners de su principal reciben un aviso.'
        : ''

  const confirm = () => {
    if (!account) return
    mutation.mutate(account.id, {
      onSuccess: () => {
        toast.success(
          action === 'password-setup'
            ? `Enlace enviado a ${account.email}`
            : `Listo: ${whoOf(account)} entra solo con su contraseña`,
        )
        onClose()
      },
      onError: error => toast.error(apiErrorMessage(error, 'No se pudo completar. Intentá de nuevo.')),
    })
  }

  const busy = mutation.isPending
  // The caller drops both at once.
  const shownAccount = useWhileOpen(account, account !== null)
  const shownAction = useWhileOpen(action, account !== null)

  return (
    <Modal
      opened={account !== null}
      onClose={() => !busy && onClose()}
      closeOnClickOutside={!busy}
      closeOnEscape={!busy}
      withCloseButton={false}
      centered
      title={<Text fw={600}>{TITLES[shownAction]}</Text>}
    >
      <Text size="sm" c="dimmed">
        {shownAccount &&
          (shownAction === 'password-setup' ? (
            <>
              Le mandamos a <span className="font-medium text-foreground">{shownAccount.email}</span> un enlace para que
              elija una contraseña nueva. Vence en 72 horas y sirve una sola vez; hasta que la cambie, su contraseña
              actual sigue funcionando. Si nunca usó su invitación, le llega una invitación nueva.{notice}
            </>
          ) : (
            <>
              <span className="font-medium text-foreground">{whoOf(shownAccount)}</span> va a entrar solo con su
              contraseña hasta que vuelva a activar la verificación desde Mi cuenta. Hacelo si perdió el teléfono y no
              tiene sus códigos de recuperación. Le avisamos por correo.{notice}
            </>
          ))}
      </Text>
      <Group justify="flex-end" gap="xs" mt="lg">
        <Button variant="default" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button color={shownAction === 'reset-two-factor' ? 'red' : undefined} onClick={confirm} loading={busy}>
          {shownAction === 'password-setup' ? 'Mandar enlace' : 'Reiniciar'}
        </Button>
      </Group>
    </Modal>
  )
}

/** «2 pasos»: the account has two-step verification on (Usuarios, Owners y zonas). */
export function TwoFactorBadge({ enabled }: { enabled: boolean | undefined }) {
  if (!enabled) return null
  return (
    <Badge
      title="Tiene la verificación en dos pasos activa"
      variant="light"
      color="green"
      size="xs"
      radius="sm"
      leftSection={<ShieldCheck className="size-3" />}
    >
      2 pasos
    </Badge>
  )
}
