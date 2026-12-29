'use client'

import { useState, type FormEvent } from 'react'
import { KeyRound, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Loader, Paper, PasswordInput, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { UpdateProfileRequest } from '@/types/api/auth'
import { useProfile } from '../hooks/use-profile'
import { useRole } from '../hooks/use-role'
import { useUpdateProfile } from '../hooks/use-update-profile'
import { PanelState } from './panel-ui'
import { PushNoticesCard } from './push-notices-card'
import { TwoFactorCard } from './two-factor-card'

function AccountForm({ initialEmail, initialName }: { initialEmail: string; initialName: string }) {
  const updateProfile = useUpdateProfile()
  // The office sees its own people by name in Tareas; an Owner shows there as "Owner", and the Developer has no Tareas.
  const { isSuperAdmin, isAdmin } = useRole()

  const [email, setEmail] = useState(initialEmail)
  const [name, setName] = useState(initialName)
  const [password, setPassword] = useState('')

  const hasChanges = email !== initialEmail || name !== initialName || password.length > 0

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()

    const data: UpdateProfileRequest = {}
    if (email !== initialEmail) data.email = email
    if (name !== initialName) data.name = name
    if (password) data.password = password
    if (!hasChanges) return

    updateProfile.mutate(data, {
      onSuccess: () => {
        // A new password logs out (useUpdateProfile says why): nothing more to show here.
        if (data.password) return
        setPassword('')
        toast.success('Cambios guardados')
      },
      onError: error => {
        const message =
          error instanceof ApiError && error.status === 409
            ? 'Ese correo ya está en uso.'
            : 'No se pudo guardar. Intentá de nuevo.'
        toast.error(message)
      },
    })
  }

  return (
    <Paper withBorder radius="md" p="md" maw={576}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <Text component="h2" fz={14} fw={600}>
            Datos de la cuenta
          </Text>
          <Text size="sm" c="dimmed" mt={2}>
            Tu nombre, tu correo electrónico y tu contraseña de acceso.
          </Text>
        </div>

        <TextInput
          id="settings-name"
          label={
            <>
              Nombre{' '}
              {(isSuperAdmin || isAdmin) && (
                <Text span c="dimmed" inherit fw={400}>
                  (así te ven en Tareas)
                </Text>
              )}
            </>
          }
          maxLength={80}
          placeholder="Mili"
          value={name}
          onChange={e => setName(e.target.value)}
        />

        <TextInput
          id="settings-email"
          label="Correo electrónico"
          type="email"
          required
          withAsterisk={false}
          placeholder="nombre@gmail.com"
          leftSection={<Mail className="size-4" />}
          value={email}
          onChange={e => setEmail(e.target.value)}
        />

        <PasswordInput
          id="settings-password"
          label={
            <>
              Nueva contraseña{' '}
              <Text span c="dimmed" inherit fw={400}>
                (opcional)
              </Text>
            </>
          }
          description="Al cambiarla se cierran todas tus sesiones, también esta: después ingresás de nuevo con la contraseña nueva."
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          minLength={6}
          autoComplete="new-password"
          placeholder="Dejá en blanco para no cambiarla"
          leftSection={<KeyRound className="size-4" />}
          visibilityToggleButtonProps={{ 'aria-label': 'Mostrar u ocultar la contraseña' }}
          value={password}
          onChange={e => setPassword(e.target.value)}
        />

        <div>
          <Button
            type="submit"
            disabled={!hasChanges || updateProfile.isPending}
            leftSection={updateProfile.isPending ? <Loader size={14} color="currentColor" /> : undefined}
          >
            {updateProfile.isPending ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </div>
      </form>
    </Paper>
  )
}

/**
 * The logged-in user's own account, for every role: Configuración → Mi cuenta for the office and an Owner, and its
 * own page (/admin/cuenta) for the Developer, who has no Configuración. Only /users/me and /auth/2fa/*: no principal
 * data. The two-step card shows only when the API reports `twoFactorEnabled` (an API without 2FA leaves it out).
 */
export function MyAccountSection() {
  const { data: profile, isLoading, isError } = useProfile()
  if (isLoading) return <PanelState kind="loading" className="max-w-xl" />
  if (isError || !profile) return <PanelState kind="error" title="No se pudo cargar tu perfil." className="max-w-xl" />
  // Giving support: the account is the user's own, and only that person changes it (the API refuses it too).
  if (profile.supportedBy) {
    return (
      <Paper withBorder radius="md" p="md">
        <Text component="h2" fz={14} fw={600}>
          La cuenta es de {profile.name || profile.email}
        </Text>
        <Text size="sm" c="dimmed" mt={4}>
          Estás dando soporte: su nombre, su correo, su contraseña y la verificación en dos pasos solo los cambia esa
          persona. Para un enlace de contraseña o reiniciar sus dos pasos, salí del soporte y usá Usuarios.
        </Text>
      </Paper>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <AccountForm key={profile.id} initialEmail={profile.email} initialName={profile.name ?? ''} />
      <PushNoticesCard />
      {typeof profile.twoFactorEnabled === 'boolean' && (
        <TwoFactorCard email={profile.email} enabled={profile.twoFactorEnabled} />
      )}
    </div>
  )
}
