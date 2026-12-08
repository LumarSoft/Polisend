'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import type { UseMutationResult } from '@tanstack/react-query'
import { CheckCircle2, LockKeyhole, PlugZap, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, Button, Group, Paper, PasswordInput, Stack, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { SaveTriunfoCredentialRequest, TriunfoCredentialStatus } from '@/types/api/triunfo'
import { formatDayTime } from '../lib/triunfo-errors'
import { md5Hex } from '../lib/md5'

/** Who reads the status: the platform owner, or the organization's own office. */
type Audience = 'owner' | 'office'

function statusLine(status: TriunfoCredentialStatus, audience: Audience): { ok: boolean; text: string } {
  if (status.configured) {
    const when = status.verifiedAt ? new Date(status.verifiedAt).toLocaleDateString('es-AR') : null
    return {
      ok: true,
      text: `Usuario ${status.username} · productor ${status.productor}${when ? ` · validado el ${when}` : ''}`,
    }
  }
  if (status.usesDefaultSettings)
    return {
      ok: true,
      text:
        audience === 'owner'
          ? 'Usa las credenciales del servidor (TRIUNFO_*).'
          : 'Conectado con el acceso que cargó soporte. Si cambiaste la contraseña en TriunfoNet, cargá la nueva acá.',
    }
  if (status.quoteFallback)
    return {
      ok: false,
      text:
        audience === 'owner'
          ? 'Sin credenciales propias: cotiza autos y motos con la cuenta de Polisend, de forma provisoria. No sincroniza su cartera ni baja documentos de Triunfo.'
          : 'Todavía sin acceso propio: las cotizaciones salen de forma provisoria con otra cuenta. La cartera y los documentos esperan tu acceso.',
    }
  return {
    ok: false,
    text:
      audience === 'owner'
        ? 'Sin credenciales: no cotiza, no sincroniza su cartera y no baja documentos de Triunfo.'
        : 'Sin acceso a Triunfo: no se cotiza, no se sincroniza la cartera ni se bajan documentos.',
  }
}

/** Which Triunfo access is in use, and since when Triunfo refuses it. */
export function TriunfoCredentialStatusView({
  status,
  audience,
}: {
  status: TriunfoCredentialStatus
  audience: Audience
}) {
  const line = statusLine(status, audience)
  // Configured is not working: no green check while Triunfo refuses them.
  const healthy = line.ok && !status.failingSince

  return (
    <>
      <Group gap={8} wrap="nowrap" align="flex-start">
        {healthy ? (
          <Text c="green" component="span" className="mt-0.5 shrink-0">
            <CheckCircle2 className="size-4" />
          </Text>
        ) : line.ok ? null : (
          <Text c="red" component="span" className="mt-0.5 shrink-0">
            <TriangleAlert className="size-4" />
          </Text>
        )}
        <Text fz={13} c={line.ok ? 'dimmed' : 'red'}>
          {line.text}
        </Text>
      </Group>

      {status.failingSince && (
        <Alert
          role="alert"
          variant="light"
          color="red"
          radius="md"
          icon={<TriangleAlert className="size-4" />}
          styles={{ message: { fontSize: 13 } }}
        >
          <span className="font-semibold">
            Triunfo rechaza estas credenciales desde el{' '}
            <span className="font-mono tabular-nums">{formatDayTime(status.failingSince)}</span>
          </span>
          {status.failureMessage ? `: «${status.failureMessage}»` : ''}. Probablemente cambiaron la contraseña en
          TriunfoNet: cargá la nueva acá abajo y todo vuelve a andar.
        </Alert>
      )}
    </>
  )
}

/**
 * Loads or replaces a Triunfo web-service access. The password is hashed to
 * MD5 here, in the browser, before the request: Triunfo takes it that way, so
 * the password itself is never sent nor stored. `children` are extra actions
 * next to the submit button.
 */
export function TriunfoCredentialForm({
  status,
  save,
  children,
}: {
  status: TriunfoCredentialStatus
  save: UseMutationResult<TriunfoCredentialStatus, Error, SaveTriunfoCredentialRequest>
  children?: ReactNode
}) {
  const [productor, setProductor] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { productor: productor.trim(), username: username.trim(), password: md5Hex(password) },
      {
        onSuccess: () => {
          toast.success('Triunfo aceptó las credenciales')
          setPassword('')
        },
        onError: error =>
          toast.error(error instanceof ApiError ? error.message : 'No se pudo guardar. Intentá de nuevo.'),
      },
    )
  }

  return (
    <>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <TextInput
          id="triunfo-productor"
          label="Código de productor"
          size="sm"
          inputMode="numeric"
          required
          withAsterisk={false}
          value={productor}
          onChange={e => setProductor(e.target.value)}
          placeholder={status.productor ?? 'Ej: 10484'}
          className="w-36"
          classNames={{ input: 'font-mono tabular-nums' }}
        />
        <TextInput
          id="triunfo-usuario"
          label="Usuario de TriunfoNet"
          size="sm"
          required
          withAsterisk={false}
          autoComplete="off"
          value={username}
          onChange={e => setUsername(e.target.value)}
          placeholder={status.username ?? 'Usuario'}
          className="w-48"
        />
        <PasswordInput
          id="triunfo-password"
          label="Contraseña de TriunfoNet"
          size="sm"
          required
          withAsterisk={false}
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="w-48"
        />
        <Button type="submit" size="sm" loading={save.isPending} leftSection={<PlugZap className="size-4" />}>
          {status.configured ? 'Reemplazar y validar' : 'Validar y guardar'}
        </Button>
        {children}
      </form>

      <TriunfoPasswordNote>
        Son el usuario y la contraseña con los que entrás a TriunfoNet: escribila tal cual, sin convertirla. El usuario
        de web service (empieza con WS) no sirve para esto: no saca el permiso para cotizar ni bajar documentos.
      </TriunfoPasswordNote>
    </>
  )
}

/**
 * How a Triunfo password travels: hashed to MD5 in this browser, validated, stored encrypted, never shown again.
 * `children` is what the user and password are, for the form it is under.
 */
export function TriunfoPasswordNote({ children }: { children: ReactNode }) {
  return (
    <Paper withBorder radius="md" p="sm" className="bg-paper-2">
      <Group gap={8} wrap="nowrap" align="flex-start">
        <Text c="violet" component="span" className="mt-0.5 shrink-0">
          <LockKeyhole className="size-4" />
        </Text>
        <Stack gap={4}>
          <Text fz={12} c="dimmed">
            {children}
          </Text>
          <Text fz={12} c="dimmed">
            <Text span fz={12} fw={500} c="var(--mantine-color-text)">
              La contraseña no sale de este navegador.
            </Text>{' '}
            Antes de enviarse se convierte acá mismo a un código (MD5), que es lo que piden los servicios de Triunfo. De
            la contraseña solo se envía ese código: se valida con Triunfo, queda guardado cifrado y no se vuelve a
            mostrar.
          </Text>
          <Text fz={12} c="dimmed">
            Usá una contraseña larga, de 12 caracteres o más: de una corta se puede deducir la original a partir de su
            código. Después de tres intentos rechazados hay que esperar 15 minutos, para que Triunfo no bloquee el
            acceso.
          </Text>
        </Stack>
      </Group>
    </Paper>
  )
}
