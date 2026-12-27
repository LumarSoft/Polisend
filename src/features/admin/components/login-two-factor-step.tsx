'use client'

import { useState, type FormEvent } from 'react'
import { AlertCircle, ArrowLeft, KeyRound, Loader2, Smartphone } from 'lucide-react'
import { Alert, Anchor, Button, Paper, Stack, Text, TextInput } from '@mantine/core'
import { appCodeInput, isAppCode, isRecoveryCode, recoveryCodeInput } from '../lib/two-factor'
import { Crossfade } from './crossfade'

export type CodeKind = 'app' | 'recovery'

interface LoginTwoFactorStepProps {
  /** Which code is asked for. The page keeps it: its column slides to its new place only when the page itself renders. */
  kind: CodeKind
  onKindChange: (kind: CodeKind) => void
  isSubmitting: boolean
  errorMessage: string | null
  onSubmit: (code: string) => void
  onClearError: () => void
  /** Back to the password (another account, or start over). */
  onBack: () => void
}

/**
 * The login's second step for an account with two-step verification: the app's 6 digits (sent as soon as the sixth
 * is typed) or one of the recovery codes.
 */
export function LoginTwoFactorStep({
  kind,
  onKindChange,
  isSubmitting,
  errorMessage,
  onSubmit,
  onClearError,
  onBack,
}: LoginTwoFactorStepProps) {
  const [code, setCode] = useState('')
  const valid = kind === 'app' ? isAppCode(code) : isRecoveryCode(code)

  const send = (value: string) => {
    onSubmit(value)
    // A wrong app code is retyped from scratch; a recovery code stays to fix a typo.
    if (kind === 'app') setCode('')
  }

  const handleChange = (raw: string) => {
    const next = kind === 'app' ? appCodeInput(raw) : recoveryCodeInput(raw)
    setCode(next)
    onClearError()
    if (kind === 'app' && isAppCode(next) && !isSubmitting) send(next)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (valid && !isSubmitting) send(code)
  }

  const switchKind = () => {
    onKindChange(kind === 'app' ? 'recovery' : 'app')
    setCode('')
    onClearError()
  }

  return (
    <Paper component="form" onSubmit={handleSubmit} withBorder radius="md" p="lg" shadow="md">
      <Crossfade swapKey={kind}>
        <div className="flex flex-col gap-4">
          <TextInput
            id={`two-factor-code-${kind}`}
            label={kind === 'app' ? 'Código de tu app de autenticación' : 'Código de recuperación'}
            description={
              kind === 'app'
                ? 'Abrí tu app de autenticación y escribí los 6 números que muestra para Polisend.'
                : 'Es uno de los 10 códigos que guardaste al activar la verificación. Cada uno sirve una sola vez.'
            }
            inputWrapperOrder={['label', 'input', 'description']}
            autoFocus
            required
            withAsterisk={false}
            readOnly={isSubmitting}
            autoComplete={kind === 'app' ? 'one-time-code' : 'off'}
            inputMode={kind === 'app' ? 'numeric' : 'text'}
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={kind === 'app' ? '123456' : 'ABCDE-FGHJK'}
            leftSection={kind === 'app' ? <Smartphone className="size-4" /> : <KeyRound className="size-4" />}
            classNames={{ input: 'font-mono text-[15px] tracking-[0.2em]', description: 'mt-1.5 leading-relaxed' }}
            value={code}
            onChange={e => handleChange(e.target.value)}
          />

          {errorMessage && (
            <Alert variant="light" color="red" radius="md" icon={<AlertCircle className="size-4" />}>
              {errorMessage}
            </Alert>
          )}

          <Button
            type="submit"
            disabled={!valid || isSubmitting}
            fullWidth
            size="md"
            leftSection={isSubmitting ? <Loader2 className="size-4 animate-spin" /> : undefined}
          >
            {isSubmitting ? 'Verificando…' : 'Verificar e ingresar'}
          </Button>

          <Stack align="center" gap={6}>
            <Anchor component="button" type="button" onClick={switchKind} size="sm" fw={500}>
              {kind === 'app' ? 'Usar un código de recuperación' : 'Usar el código de la app'}
            </Anchor>
            {kind === 'recovery' && (
              <Text size="xs" c="dimmed" ta="center" className="leading-relaxed">
                ¿Tampoco tenés los códigos? Pedile a quien administra tu cuenta que reinicie tu verificación en dos
                pasos.
              </Text>
            )}
            <Button
              type="button"
              variant="subtle"
              color="gray"
              size="xs"
              onClick={onBack}
              leftSection={<ArrowLeft className="size-3.5" />}
            >
              Volver a la contraseña
            </Button>
          </Stack>
        </div>
      </Crossfade>
    </Paper>
  )
}
