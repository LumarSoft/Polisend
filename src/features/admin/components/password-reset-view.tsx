'use client'

import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RotateCw,
} from 'lucide-react'
import { Alert, Anchor, Button, Paper, PasswordInput, Text, TextInput, ThemeIcon, Title } from '@mantine/core'
import { BrandMark } from '@/components/brand-mark'
import { readRememberedLoginEmail } from '../hooks/use-login'
import { usePasswordReset } from '../hooks/use-password-reset'
import { CenteredColumn } from './centered-column'
import { Crossfade } from './crossfade'

const MIN_PASSWORD_LENGTH = 6
const CODE_LENGTH = 6
const SENT_MESSAGE = 'Si el correo tiene una cuenta, te mandamos un código.'

const subscribeNothing = () => () => {}

/** The eye of the password fields, with the panel's icons. */
const PasswordEye = ({ reveal }: { reveal: boolean }) =>
  reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />

/**
 * /admin/recuperar («¿Olvidaste tu contraseña?»): the e-mail, then the 6-digit code the API mails with the new
 * password, then back to the login. Public: no session is read or needed, and the page never logs in.
 */
export function PasswordResetView() {
  const reset = usePasswordReset()
  const { step } = reset

  return (
    <CenteredColumn className="max-w-[420px]">
      <BrandMark size={44} className="mx-auto mb-4 rounded-xl" />
      <Crossfade swapKey={step.kind}>
        {step.kind === 'done' ? (
          <Paper withBorder radius="md" p="lg" shadow="md" ta="center">
            <ThemeIcon variant="light" color="green" size={40} radius="xl" mx="auto" mb="sm">
              <CheckCircle2 className="size-5" />
            </ThemeIcon>
            <Title order={1} fz={18} fw={600} className="leading-tight">
              Listo, ya podés iniciar sesión
            </Title>
            <Text size="sm" c="dimmed" mt="xs" className="leading-relaxed">
              Ingresá con <span className="font-medium text-foreground">{step.email}</span> y tu contraseña nueva. Las
              sesiones que tenías abiertas se cerraron. Si tenés la verificación en dos pasos activa, el ingreso te pide
              el código de tu app como siempre.
            </Text>
            <Button component={Link} href="/admin/login" fullWidth size="md" mt="md">
              Ir a iniciar sesión
            </Button>
          </Paper>
        ) : (
          <>
            <Header
              title={step.kind === 'email' ? '¿Olvidaste tu contraseña?' : 'Elegí una contraseña nueva'}
              subtitle={
                step.kind === 'email'
                  ? 'Escribí el correo con el que entrás al panel y te mandamos un código para elegir una nueva.'
                  : SENT_MESSAGE
              }
            />
            {step.kind === 'email' ? (
              <EmailStep
                defaultEmail={step.email}
                isSending={reset.isSending}
                error={reset.error}
                onChange={reset.clearError}
                onSubmit={reset.sendCode}
              />
            ) : (
              <CodeStep
                email={step.email}
                resent={reset.resent}
                resendIn={reset.resendIn}
                isSending={reset.isSending}
                isConfirming={reset.isConfirming}
                error={reset.error}
                onChange={reset.clearError}
                onResend={reset.resend}
                onChangeEmail={reset.changeEmail}
                onSubmit={reset.submitCode}
              />
            )}
            <Text size="sm" ta="center" mt="lg">
              <Anchor component={Link} href="/admin/login" c="dimmed" className="inline-flex items-center gap-1.5">
                <ArrowLeft className="size-3.5" />
                Volver a iniciar sesión
              </Anchor>
            </Text>
          </>
        )}
      </Crossfade>
    </CenteredColumn>
  )
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-6 text-center">
      <Text size="xs" c="dimmed" mb={6}>
        Polisend · Panel de administración
      </Text>
      <Title order={1} fz={22} fw={600} lts="-0.02em">
        {title}
      </Title>
      <Text size="sm" c="dimmed" mt={6}>
        {subtitle}
      </Text>
    </div>
  )
}

function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <Alert role="alert" variant="light" color="red" radius="md" icon={<AlertCircle className="size-4" />}>
      {children}
    </Alert>
  )
}

/** The card every step's form sits in. */
function FormCard({ onSubmit, children }: { onSubmit: (e: FormEvent) => void; children: ReactNode }) {
  return (
    <Paper
      component="form"
      onSubmit={onSubmit}
      withBorder
      radius="md"
      p="lg"
      shadow="md"
      className="flex flex-col gap-4"
    >
      {children}
    </Paper>
  )
}

interface EmailStepProps {
  defaultEmail?: string
  isSending: boolean
  error: string | null
  onChange: () => void
  onSubmit: (email: string) => void
}

function EmailStep({ defaultEmail, isSending, error, onChange, onSubmit }: EmailStepProps) {
  // The e-mail typed in the login form (handed over in this tab's storage, never in the URL), until another is typed.
  const rememberedEmail = useSyncExternalStore(subscribeNothing, readRememberedLoginEmail, () => '')
  const [typedEmail, setEmail] = useState<string | null>(defaultEmail ?? null)
  const email = typedEmail ?? rememberedEmail

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit(email)
  }

  return (
    <FormCard onSubmit={handleSubmit}>
      <TextInput
        id="reset-email"
        type="email"
        label="Correo electrónico"
        autoComplete="username"
        autoFocus
        required
        withAsterisk={false}
        placeholder="nombre@tuproductora.com"
        leftSection={<Mail className="size-4" />}
        value={email}
        onChange={e => {
          setEmail(e.target.value)
          onChange()
        }}
      />

      {error && <ErrorLine>{error}</ErrorLine>}

      <Button
        type="submit"
        disabled={isSending || email.trim() === ''}
        fullWidth
        size="md"
        leftSection={isSending ? <Loader2 className="size-4 animate-spin" /> : undefined}
      >
        {isSending ? 'Enviando…' : 'Mandame un código'}
      </Button>
    </FormCard>
  )
}

interface CodeStepProps {
  email: string
  resent: boolean
  resendIn: number
  isSending: boolean
  isConfirming: boolean
  error: string | null
  onChange: () => void
  onResend: () => void
  onChangeEmail: () => void
  onSubmit: (code: string, password: string) => void
}

function CodeStep({
  email,
  resent,
  resendIn,
  isSending,
  isConfirming,
  error,
  onChange,
  onResend,
  onChangeEmail,
  onSubmit,
}: CodeStepProps) {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH
  const mismatch = confirmation.length > 0 && confirmation !== password
  const valid = code.length === CODE_LENGTH && password.length >= MIN_PASSWORD_LENGTH && confirmation === password

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (valid && !isConfirming) onSubmit(code, password)
  }

  return (
    <FormCard onSubmit={handleSubmit}>
      <div>
        {/* Read-only, for password managers to save the new password under the right account. */}
        <TextInput
          id="reset-account"
          type="email"
          label="Tu cuenta"
          autoComplete="username"
          readOnly
          variant="filled"
          leftSection={<Mail className="size-4" />}
          classNames={{ input: 'text-muted-foreground' }}
          value={email}
        />
        <Anchor component="button" type="button" onClick={onChangeEmail} size="xs" c="dimmed" mt={6}>
          Usar otro correo
        </Anchor>
      </div>

      <TextInput
        id="reset-code"
        label="Código del correo"
        description={
          <>
            {resent ? 'Te mandamos un código nuevo: vale solo el último. ' : ''}Vence a los 15 minutos. Si no llega,
            revisá el correo no deseado.
          </>
        }
        inputWrapperOrder={['label', 'input', 'description']}
        classNames={{ input: 'font-mono tracking-[0.3em]', description: 'mt-1.5' }}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        withAsterisk={false}
        maxLength={CODE_LENGTH}
        placeholder="123456"
        leftSection={<KeyRound className="size-4" />}
        value={code}
        onChange={e => {
          setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))
          onChange()
        }}
      />

      <PasswordInput
        id="reset-password"
        label="Contraseña nueva"
        description={`Al menos ${MIN_PASSWORD_LENGTH} caracteres.`}
        inputWrapperOrder={['label', 'input', 'description']}
        classNames={{ description: tooShort ? 'mt-1.5 text-destructive' : 'mt-1.5' }}
        autoComplete="new-password"
        required
        withAsterisk={false}
        minLength={MIN_PASSWORD_LENGTH}
        leftSection={<Lock className="size-4" />}
        visible={showPassword}
        onVisibilityChange={setShowPassword}
        visibilityToggleIcon={PasswordEye}
        visibilityToggleFocusable
        visibilityToggleButtonProps={{ 'aria-label': showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña' }}
        aria-invalid={tooShort || undefined}
        value={password}
        onChange={e => {
          setPassword(e.target.value)
          onChange()
        }}
      />

      <PasswordInput
        id="reset-confirmation"
        label="Repetila"
        autoComplete="new-password"
        required
        withAsterisk={false}
        leftSection={<Lock className="size-4" />}
        visible={showPassword}
        onVisibilityChange={setShowPassword}
        visibilityToggleIcon={PasswordEye}
        visibilityToggleButtonProps={{ 'aria-label': showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña' }}
        aria-invalid={mismatch || undefined}
        error={mismatch ? 'Las dos contraseñas no coinciden.' : undefined}
        value={confirmation}
        onChange={e => {
          setConfirmation(e.target.value)
          onChange()
        }}
      />

      {error && <ErrorLine>{error}</ErrorLine>}

      <Button
        type="submit"
        disabled={!valid || isConfirming}
        fullWidth
        size="md"
        leftSection={isConfirming ? <Loader2 className="size-4 animate-spin" /> : undefined}
      >
        {isConfirming ? 'Guardando…' : 'Guardar contraseña'}
      </Button>

      <Button
        type="button"
        variant="default"
        disabled={resendIn > 0 || isSending}
        onClick={onResend}
        fullWidth
        leftSection={isSending ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
      >
        {resendIn > 0 ? (
          // One child: the button lays its label out as a flex row, which would drop the spaces around the number.
          <span>
            Reenviar código en <span className="font-mono tabular-nums">{resendIn}</span> s
          </span>
        ) : (
          'Reenviar código'
        )}
      </Button>
    </FormCard>
  )
}
