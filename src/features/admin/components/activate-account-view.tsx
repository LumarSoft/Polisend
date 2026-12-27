'use client'

import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Link2Off, Loader2, Lock, Mail, RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Button, Center, Loader, Paper, PasswordInput, Text, TextInput, ThemeIcon, Title } from '@mantine/core'
import { BrandMark } from '@/components/brand-mark'
import type { PasswordSetupInfo } from '@/types/api/password-setup'
import { SESSION_ENDED_TOAST_ID, useAuth } from '../context/auth-context'
import { useAccountActivation } from '../hooks/use-account-activation'
import { dropLinkTokenFromUrl, readLinkToken } from '../lib/link-token'
import { CenteredColumn } from './centered-column'
import { Crossfade } from './crossfade'

const MIN_PASSWORD_LENGTH = 6
const INVALID_LINK_MESSAGE = 'El enlace no es válido o ya venció. Pedí uno nuevo a quien administra tu cuenta.'

const subscribeNothing = () => () => {}

/** The eye of the password fields, with the panel's icons. */
const PasswordEye = ({ reveal }: { reveal: boolean }) =>
  reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />

/**
 * Whether this page load already ended the session the browser held when the link was opened. Module state, not
 * component state: the panel content remounts on every session change (src/app/admin/providers.tsx), and a remount
 * must not take a login made later in another tab for the opening session.
 */
let openingSessionChecked = false

/**
 * /admin/activar: the person chooses its password from a mailed link (an invitation or a reset). Public: no session
 * is used, and one held in this browser ends before the form shows (the account's older sessions end on success
 * anyway). Every string from the API is plain text. Never logs in: success leads to /admin/login.
 */
export function ActivateAccountView() {
  // Read in the browser only (undefined on the server and while hydrating).
  const token = useSyncExternalStore(subscribeNothing, readLinkToken, () => undefined)
  const { hydrated, isAuthenticated, logout } = useAuth()
  const activation = useAccountActivation(token ?? null)
  // Only the session this browser held when the link was opened ends, once. A login made afterwards in another tab
  // (this person's, after choosing the password, or anyone's) is not this page's to end, however long it stays open.
  const sessionCleared = hydrated && (!isAuthenticated || openingSessionChecked)

  // The token never stays in the address bar, the history or a bookmark: it lives only in memory from here on.
  useEffect(() => {
    if (token !== undefined) dropLinkTokenFromUrl()
  }, [token])

  useEffect(() => {
    if (!hydrated || openingSessionChecked) return
    openingSessionChecked = true
    if (isAuthenticated) logout()
  }, [hydrated, isAuthenticated, logout])

  // A dead session held in this browser announces itself on the way out; on this page it is noise.
  useEffect(() => {
    if (sessionCleared) toast.dismiss(SESSION_ENDED_TOAST_ID)
  }, [sessionCleared])

  const { state } = activation
  const loading = token === undefined || !sessionCleared || state.kind === 'loading'
  return (
    <CenteredColumn className="max-w-[420px]">
      <Crossfade swapKey={loading ? 'loading' : state.kind}>
        {loading ? (
          // About as tall as the form, so the page stays put when it shows.
          <Center mih={480}>
            <Loader size="sm" />
          </Center>
        ) : state.kind === 'missing' || state.kind === 'invalid' ? (
          <Notice icon={<Link2Off className="size-5" />} title="Este enlace ya no sirve">
            <p>{INVALID_LINK_MESSAGE}</p>
            {state.kind === 'missing' && (
              <p className="mt-2">Si recargaste esta página, abrí de nuevo el enlace desde tu correo.</p>
            )}
          </Notice>
        ) : state.kind === 'unreachable' ? (
          <Notice icon={<AlertCircle className="size-5" />} title="No pudimos abrir el enlace">
            <p>Revisá tu conexión a internet y probá de nuevo.</p>
            <Button
              type="button"
              variant="default"
              mt="md"
              onClick={activation.retry}
              leftSection={<RotateCw className="size-4" />}
            >
              Probar de nuevo
            </Button>
          </Notice>
        ) : state.kind === 'done' ? (
          <Notice
            icon={<CheckCircle2 className="size-5" />}
            title="Listo: ya podés entrar con tu nueva contraseña"
            tone="success"
          >
            <p>
              Ingresá con <span className="font-medium text-foreground">{state.info.email}</span> y la contraseña que
              elegiste.
            </p>
            <Button component={Link} href="/admin/login" fullWidth size="md" mt="md">
              Ir a iniciar sesión
            </Button>
          </Notice>
        ) : (
          <PasswordForm
            info={state.info}
            isSubmitting={activation.isSubmitting}
            submitError={activation.submitError}
            onChange={activation.clearSubmitError}
            onSubmit={activation.submit}
          />
        )}
      </Crossfade>
    </CenteredColumn>
  )
}

function greeting({ name, kind, organizationName }: PasswordSetupInfo): string {
  const hello = name ? `Hola ${name}` : 'Hola'
  return kind === 'reset'
    ? `${hello}, elegí una contraseña nueva para entrar a ${organizationName}.`
    : `${hello}, elegí tu contraseña para entrar a ${organizationName}.`
}

interface PasswordFormProps {
  info: PasswordSetupInfo
  isSubmitting: boolean
  submitError: string | null
  onChange: () => void
  onSubmit: (password: string) => void
}

function PasswordForm({ info, isSubmitting, submitError, onChange, onSubmit }: PasswordFormProps) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH
  const mismatch = confirmation.length > 0 && confirmation !== password
  const valid = password.length >= MIN_PASSWORD_LENGTH && confirmation === password

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (valid && !isSubmitting) onSubmit(password)
  }

  return (
    <>
      <div className="mb-6 text-center">
        <BrandMark size={44} className="mx-auto mb-4 rounded-xl" />
        <Text size="xs" c="dimmed" mb={6}>
          Polisend — {info.organizationName}
        </Text>
        <Title order={1} fz={22} fw={600} lts="-0.02em">
          {info.kind === 'reset' ? 'Elegí una contraseña nueva' : 'Elegí tu contraseña para entrar'}
        </Title>
        <Text size="sm" c="dimmed" mt={6}>
          {greeting(info)}
        </Text>
      </div>

      <Paper
        component="form"
        onSubmit={handleSubmit}
        withBorder
        radius="md"
        p="lg"
        shadow="md"
        className="flex flex-col gap-4"
      >
        {/* Read-only, for password managers to save the new password under the right account. */}
        <TextInput
          id="activate-email"
          type="email"
          label="Tu cuenta"
          autoComplete="username"
          readOnly
          variant="filled"
          leftSection={<Mail className="size-4" />}
          classNames={{ input: 'text-muted-foreground' }}
          value={info.email}
        />

        <PasswordInput
          id="activate-password"
          label={info.kind === 'reset' ? 'Contraseña nueva' : 'Contraseña'}
          description={`Al menos ${MIN_PASSWORD_LENGTH} caracteres.`}
          inputWrapperOrder={['label', 'input', 'description']}
          classNames={{ description: tooShort ? 'mt-1.5 text-destructive' : 'mt-1.5' }}
          autoComplete="new-password"
          autoFocus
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
          id="activate-confirmation"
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

        {info.kind === 'reset' && (
          <Text size="xs" c="dimmed" className="leading-relaxed">
            Hasta que la cambies, tu contraseña actual sigue funcionando. Si tenés la verificación en dos pasos activa,
            sigue activa.
          </Text>
        )}

        {submitError && (
          <Alert variant="light" color="red" radius="md" icon={<AlertCircle className="size-4" />}>
            {submitError}
          </Alert>
        )}

        <Button
          type="submit"
          disabled={!valid || isSubmitting}
          fullWidth
          size="md"
          mt={4}
          leftSection={isSubmitting ? <Loader2 className="size-4 animate-spin" /> : undefined}
        >
          {isSubmitting ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </Paper>
    </>
  )
}

interface NoticeProps {
  icon: ReactNode
  title: string
  tone?: 'neutral' | 'success'
  children: ReactNode
}

function Notice({ icon, title, tone = 'neutral', children }: NoticeProps) {
  return (
    <div className="text-center">
      <BrandMark size={44} className="mx-auto mb-4 rounded-xl" />
      <Paper withBorder radius="md" p="lg" shadow="md">
        <ThemeIcon
          variant="light"
          color={tone === 'success' ? 'green' : 'gray'}
          size={40}
          radius="xl"
          mx="auto"
          mb="sm"
        >
          {icon}
        </ThemeIcon>
        <Title order={1} fz={18} fw={600} className="leading-tight">
          {title}
        </Title>
        <div className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
      </Paper>
    </div>
  )
}
