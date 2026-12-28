'use client'

import { useState, type FormEvent } from 'react'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Button, Group, Loader, PasswordInput, Text, TextInput } from '@mantine/core'
import { useTwoFactorActions } from '../hooks/use-two-factor'
import { anyCodeInput, isAppCode, isRecoveryCode, twoFactorErrorCode, twoFactorErrorMessage } from '../lib/two-factor'
import { Modal } from './panel-modal'

interface TwoFactorDisableDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** "Desactivar": the current password plus a code of the app or a recovery code. */
export function TwoFactorDisableDialog({ open, onOpenChange }: TwoFactorDisableDialogProps) {
  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      centered
      size={448}
      title={<Text fw={600}>Desactivar la verificación en dos pasos</Text>}
    >
      {/* Mounted only while open: the password and the code are forgotten when it closes. */}
      {open && <DisableForm onDone={() => onOpenChange(false)} />}
    </Modal>
  )
}

function DisableForm({ onDone }: { onDone: () => void }) {
  const { disable } = useTwoFactorActions()
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const valid = password.length > 0 && (isAppCode(code) || isRecoveryCode(code))

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid || disable.isPending) return
    setError(null)
    disable.mutate(
      { password, code },
      {
        onSuccess: () => {
          toast.success('Desactivaste la verificación en dos pasos')
          onDone()
        },
        onError: err => {
          if (twoFactorErrorCode(err) === 'TWO_FACTOR_NOT_ENABLED') {
            toast.info('La verificación en dos pasos ya estaba desactivada')
            onDone()
            return
          }
          setCode('')
          setError(twoFactorErrorMessage(err, 'No se pudo desactivar. Intentá de nuevo.'))
        },
      },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Text size="sm" c="dimmed">
        Tu cuenta va a quedar protegida solo con la contraseña. Para confirmar que sos vos, escribí tu contraseña y un
        código de tu app (o uno de tus códigos de recuperación).
      </Text>

      <PasswordInput
        id="two-factor-disable-password"
        label="Contraseña"
        autoComplete="current-password"
        autoFocus
        data-autofocus
        visibilityToggleButtonProps={{ 'aria-label': 'Mostrar u ocultar la contraseña' }}
        value={password}
        onChange={e => {
          setPassword(e.target.value)
          setError(null)
        }}
      />

      <TextInput
        id="two-factor-disable-code"
        label="Código de tu app o código de recuperación"
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="123456 o ABCDE-FGHJK"
        classNames={{ input: 'font-mono tracking-[0.15em] tabular-nums' }}
        value={code}
        onChange={e => {
          setCode(anyCodeInput(e.target.value))
          setError(null)
        }}
      />

      {error && (
        <Alert variant="light" color="red" radius="md" icon={<AlertCircle className="size-4" />}>
          {error}
        </Alert>
      )}

      <Group justify="flex-end" gap="xs">
        <Button type="button" variant="default" onClick={onDone}>
          Cancelar
        </Button>
        <Button
          type="submit"
          color="red"
          disabled={!valid || disable.isPending}
          leftSection={disable.isPending ? <Loader size={14} color="currentColor" /> : undefined}
        >
          {disable.isPending ? 'Desactivando…' : 'Desactivar'}
        </Button>
      </Group>
    </form>
  )
}
