'use client'

import { useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { AlertCircle, Copy, RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Alert, Anchor, Button, Loader, Skeleton, Text, TextInput } from '@mantine/core'
import type { TwoFactorSetupResponse } from '@/types/api/two-factor'
import type { TwoFactorEnrollment } from '../hooks/use-two-factor-enrollment'
import { copyToClipboard } from '../lib/clipboard'
import { AUTHENTICATOR_APPS, appCodeInput, formatSecret, isAppCode } from '../lib/two-factor'
import { Crossfade } from './crossfade'
import { TwoFactorRecoveryCodes } from './two-factor-recovery-codes'
import { Modal } from './panel-modal'

interface TwoFactorEnableDialogProps {
  email: string
  /** Lives in the card: the dialog stays mounted (with the recovery codes) when the profile turns 2FA on. */
  enrollment: TwoFactorEnrollment
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** "Activar": scan the QR (or type the key), confirm a code, then save the recovery codes. */
export function TwoFactorEnableDialog({ email, enrollment, open, onOpenChange }: TwoFactorEnableDialogProps) {
  const showingCodes = enrollment.phase === 'codes'

  const failed = enrollment.error !== null && !enrollment.isPreparing
  const stage = showingCodes
    ? 'codes'
    : enrollment.alreadyEnabled
      ? 'already-enabled'
      : enrollment.secret
        ? 'scan'
        : failed
          ? 'error'
          : 'loading'

  const finish = () => {
    onOpenChange(false)
    toast.success('Activaste la verificación en dos pasos')
  }

  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      // Forgets the key and the codes once it is gone: before that, the dialog would change while it fades out.
      onExitTransitionEnd={enrollment.close}
      // The recovery codes are never shown again: only "Listo" closes that step.
      withCloseButton={!showingCodes}
      closeOnEscape={!showingCodes}
      closeOnClickOutside={!showingCodes}
      centered
      size={448}
      title={
        <Crossfade swapKey={showingCodes ? 'codes' : 'scan'}>
          <Text fw={600}>
            {showingCodes ? 'Guardá tus códigos de recuperación' : 'Activar la verificación en dos pasos'}
          </Text>
        </Crossfade>
      }
    >
      <Crossfade swapKey={stage}>
        <Text size="sm" c="dimmed" mb="md">
          {showingCodes
            ? 'La verificación en dos pasos ya está activa. Desde ahora el panel te pide un código de tu app cada vez que entrás.'
            : `Usá una app de autenticación en tu teléfono: ${AUTHENTICATOR_APPS.join(', ')} u otra que lea códigos QR.`}
        </Text>

        {showingCodes ? (
          <TwoFactorRecoveryCodes email={email} codes={enrollment.recoveryCodes} onDone={finish} />
        ) : enrollment.alreadyEnabled ? (
          <div className="flex flex-col gap-4">
            <Text size="sm">{enrollment.error}</Text>
            <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          </div>
        ) : enrollment.secret ? (
          <ScanStep
            setup={enrollment.secret}
            error={enrollment.error}
            isConfirming={enrollment.isConfirming}
            onConfirm={enrollment.confirm}
            onClearError={enrollment.clearError}
          />
        ) : enrollment.error && failed ? (
          <div className="flex flex-col gap-4">
            <ErrorNote message={enrollment.error} />
            <Button
              type="button"
              variant="default"
              leftSection={<RotateCw className="size-4" />}
              onClick={enrollment.start}
            >
              Probar de nuevo
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-2">
            <Skeleton h={184} w={184} radius="md" />
            <Skeleton h={16} w={224} radius="sm" />
          </div>
        )}
      </Crossfade>
    </Modal>
  )
}

interface ScanStepProps {
  setup: TwoFactorSetupResponse
  error: string | null
  isConfirming: boolean
  onConfirm: (code: string) => void
  onClearError: () => void
}

function ScanStep({ setup, error, isConfirming, onConfirm, onClearError }: ScanStepProps) {
  const [code, setCode] = useState('')
  // Only an otpauth URI becomes a link (to open the app on the same phone).
  const appLink = setup.otpauthUrl.startsWith('otpauth://') ? setup.otpauthUrl : null

  const copyKey = async () => {
    if (await copyToClipboard(setup.secret)) toast.success('Clave copiada')
    else toast.error('No se pudo copiar. Escribila a mano.')
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (isAppCode(code) && !isConfirming) onConfirm(code)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <section className="flex flex-col gap-3">
        <Text component="h3" size="sm" fw={500}>
          1. Escaneá este código con tu app
        </Text>
        <div className="flex justify-center">
          <QRCodeSVG
            value={setup.otpauthUrl}
            size={184}
            marginSize={2}
            level="M"
            title="Código QR para tu app de autenticación"
            className="rounded-md ring-1 ring-line-2"
          />
        </div>
        {appLink && (
          <Anchor href={appLink} size="xs" fw={500} ta="center" className="sm:hidden">
            Estoy en el teléfono: abrir en mi app
          </Anchor>
        )}
        <div className="flex flex-col gap-1.5">
          <Text size="xs" c="dimmed">
            ¿No podés escanearlo? Cargá esta clave a mano:
          </Text>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 rounded-md border border-line-2 bg-canvas px-3 py-2 font-mono text-[13px] tracking-wider break-all text-foreground">
              {formatSecret(setup.secret)}
            </code>
            <ActionIcon
              type="button"
              variant="default"
              size={36}
              aria-label="Copiar clave"
              onClick={() => void copyKey()}
            >
              <Copy className="size-4" />
            </ActionIcon>
          </div>
        </div>
      </section>

      <TextInput
        id="two-factor-confirm-code"
        label="2. Escribí el código de 6 números que muestra la app"
        autoComplete="one-time-code"
        inputMode="numeric"
        placeholder="123456"
        classNames={{ input: 'font-mono text-[15px] tracking-[0.2em] tabular-nums' }}
        value={code}
        onChange={e => {
          setCode(appCodeInput(e.target.value))
          onClearError()
        }}
      />

      {error && <ErrorNote message={error} />}

      <Button
        type="submit"
        fullWidth
        disabled={!isAppCode(code) || isConfirming}
        leftSection={isConfirming ? <Loader size={14} color="currentColor" /> : undefined}
      >
        {isConfirming ? 'Activando…' : 'Confirmar y activar'}
      </Button>
    </form>
  )
}

function ErrorNote({ message }: { message: string }) {
  return (
    <Alert variant="light" color="red" radius="md" icon={<AlertCircle className="size-4" />}>
      {message}
    </Alert>
  )
}
