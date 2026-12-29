'use client'

import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { Alert, Anchor, Button, Group, Input, Paper, PasswordInput, Text, TextInput, Title } from '@mantine/core'
import { BrandMark } from '@/components/brand-mark'
import { useAuth } from '../context/auth-context'
import { readRememberedLoginEmail, rememberLoginEmail, useLoginSubmit } from '../hooks/use-login'
import { useRole } from '../hooks/use-role'
import { homePathFor } from '../lib/roles'
import { takeSupportLink } from '../lib/support-link'
import { CenteredColumn } from './centered-column'
import { Crossfade } from './crossfade'
import { LoginTwoFactorStep, type CodeKind } from './login-two-factor-step'

const subscribeNothing = () => () => {}

/** The eye of the password field, with the panel's icons. */
const PasswordEye = ({ reveal }: { reveal: boolean }) =>
  reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />

export function LoginForm() {
  const router = useRouter()
  const { isAuthenticated, hydrated } = useAuth()
  const { role } = useRole()
  const login = useLoginSubmit()

  // The e-mail /admin/activar left, until the person types another.
  const rememberedEmail = useSyncExternalStore(subscribeNothing, readRememberedLoginEmail, () => '')
  const [typedEmail, setEmail] = useState<string | null>(null)
  const email = typedEmail ?? rememberedEmail
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [codeKind, setCodeKind] = useState<CodeKind>('app')

  // Logged in (here or already): to the case of a support e-mail that led here, or to the role's home once the profile
  // says which.
  useEffect(() => {
    if (hydrated && isAuthenticated && role) router.replace(takeSupportLink() ?? homePathFor(role))
  }, [hydrated, isAuthenticated, role, router])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setCodeKind('app')
    login.submitPassword({ email, password })
  }

  const errorMessage = login.errorMessage
  const onCodeStep = login.step.kind === 'two-factor'

  return (
    <CenteredColumn className="max-w-[400px]">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="text-center">
          <BrandMark size={44} className="mx-auto mb-4 rounded-xl" />
          <Text size="xs" c="dimmed" mb={6}>
            Polisend · Panel de administración
          </Text>
        </div>

        <Crossfade swapKey={login.step.kind}>
          <div className="mb-6 text-center">
            <Title order={1} fz={22} fw={600} lts="-0.02em">
              {onCodeStep ? 'Verificación en dos pasos' : 'Iniciá sesión'}
            </Title>
            <Text size="sm" c="dimmed" mt={6}>
              {onCodeStep
                ? 'Tu cuenta tiene la verificación en dos pasos activa.'
                : 'Gestioná usuarios y la configuración de la plataforma.'}
            </Text>
          </div>

          {onCodeStep ? (
            <LoginTwoFactorStep
              kind={codeKind}
              onKindChange={setCodeKind}
              isSubmitting={login.isSubmitting}
              errorMessage={errorMessage}
              onSubmit={login.submitCode}
              onClearError={login.clearError}
              onBack={login.restart}
            />
          ) : (
            <Paper
              component="form"
              onSubmit={handleSubmit}
              withBorder
              radius="md"
              p="lg"
              shadow="md"
              className="flex flex-col gap-4"
            >
              <TextInput
                id="email"
                type="email"
                label="Correo electrónico"
                autoComplete="email"
                required
                withAsterisk={false}
                placeholder="nombre@tuproductora.com"
                leftSection={<Mail className="size-4" />}
                value={email}
                onChange={e => {
                  setEmail(e.target.value)
                  login.clearError()
                }}
              />

              <div>
                <Group justify="space-between" align="baseline" gap="sm" mb={4}>
                  <Input.Label htmlFor="password">Contraseña</Input.Label>
                  {/* The typed e-mail goes along in this tab's storage, never in the URL. */}
                  <Anchor
                    component={Link}
                    href="/admin/recuperar"
                    onClick={() => {
                      if (email.trim()) rememberLoginEmail(email.trim())
                    }}
                    size="xs"
                    c="dimmed"
                  >
                    ¿Olvidaste tu contraseña?
                  </Anchor>
                </Group>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  leftSection={<Lock className="size-4" />}
                  visible={showPassword}
                  onVisibilityChange={setShowPassword}
                  visibilityToggleIcon={PasswordEye}
                  visibilityToggleFocusable
                  visibilityToggleButtonProps={{
                    'aria-label': showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña',
                  }}
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value)
                    login.clearError()
                  }}
                />
              </div>

              {errorMessage && (
                <Alert variant="light" color="red" radius="md" icon={<AlertCircle className="size-4" />}>
                  {errorMessage}
                </Alert>
              )}

              <Button
                type="submit"
                disabled={login.isSubmitting}
                fullWidth
                size="md"
                mt={4}
                leftSection={login.isSubmitting ? <Loader2 className="size-4 animate-spin" /> : undefined}
              >
                {login.isSubmitting ? 'Ingresando…' : 'Iniciar sesión'}
              </Button>
            </Paper>
          )}
        </Crossfade>

        <Text size="xs" c="dimmed" ta="center" mt="lg">
          Polisend · desarrollado por Lumarsoft
        </Text>
      </motion.div>
    </CenteredColumn>
  )
}
