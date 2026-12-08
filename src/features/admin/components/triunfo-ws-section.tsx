'use client'

import { useState, type FormEvent } from 'react'
import { CheckCircle2, PlugZap, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Paper, PasswordInput, Stack, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { TriunfoWsCredentialStatus } from '@/types/api/triunfo'
import { useSaveTriunfoWsCredential, useTriunfoWsCredential } from '../hooks/use-triunfo-access'
import { md5Hex } from '../lib/md5'
import { TriunfoPasswordNote } from './triunfo-credential-form'
import { PanelState } from './panel-ui'

/**
 * The Owner's Triunfo web-service user ("WS…"), for the whole network: it reads the novedades of every zone. It
 * cannot get a token, so quoting and documents stay with each principal's and each productor's TriunfoNet user.
 */
export function TriunfoWsSection() {
  const { data: status, isLoading, isError } = useTriunfoWsCredential(true)

  return (
    <Paper withBorder radius="md" p="md" className="max-w-3xl">
      <Text component="h2" fz={14} fw={600}>
        Usuario web service de tus zonas
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        El usuario que Triunfo habilitó para tu red (empieza con WS). Trae las novedades de la cartera de todos los
        productores de tus zonas. No sirve para cotizar ni para bajar documentos: para eso cada principal y cada
        productor carga su usuario de TriunfoNet.
      </Text>
      <Stack gap="md" mt="md">
        {isLoading && <PanelState kind="loading" bare />}
        {isError && <PanelState kind="error" title="No se pudo cargar el usuario web service." bare />}
        {status && (
          <>
            <WsStatusLine status={status} />
            <WsForm key={`${status.username ?? ''}|${status.verifiedCode ?? ''}`} status={status} />
          </>
        )}
      </Stack>
    </Paper>
  )
}

function WsStatusLine({ status }: { status: TriunfoWsCredentialStatus }) {
  if (!status.configured) {
    return (
      <Group gap={8} wrap="nowrap" align="flex-start">
        <Text c="red" component="span" className="mt-0.5 shrink-0">
          <TriangleAlert className="size-4" />
        </Text>
        <Text fz={13} c="red">
          Todavía sin usuario web service: las novedades de tus zonas no se pueden traer.
        </Text>
      </Group>
    )
  }
  const when = status.verifiedAt ? new Date(status.verifiedAt).toLocaleDateString('es-AR') : null
  return (
    <Group gap={8} wrap="nowrap" align="flex-start">
      <Text c="green" component="span" className="mt-0.5 shrink-0">
        <CheckCircle2 className="size-4" />
      </Text>
      <Text fz={13} c="dimmed">
        Usuario {status.username}
        {when ? ` · validado el ${when}` : ''}
        {status.verifiedCode ? ` con el productor ${status.verifiedCode}` : ''}
      </Text>
    </Group>
  )
}

/** Loads or replaces the user; with one loaded, it comes filled in so only the password has to be typed. */
function WsForm({ status }: { status: TriunfoWsCredentialStatus }) {
  const save = useSaveTriunfoWsCredential()
  const [username, setUsername] = useState(status.username ?? '')
  const [password, setPassword] = useState('')
  const [productor, setProductor] = useState(status.verifiedCode ?? '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { username: username.trim(), password: md5Hex(password), productor: productor.trim() },
      {
        onSuccess: () => {
          toast.success('Triunfo aceptó el usuario web service')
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
          id="triunfo-ws-usuario"
          label="Usuario web service"
          size="sm"
          required
          withAsterisk={false}
          autoComplete="off"
          value={username}
          onChange={e => setUsername(e.target.value)}
          placeholder="WS…"
          className="w-60"
        />
        <PasswordInput
          id="triunfo-ws-password"
          label="Contraseña"
          size="sm"
          required
          withAsterisk={false}
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="w-48"
        />
        <TextInput
          id="triunfo-ws-productor"
          label="Productor para validar"
          size="sm"
          inputMode="numeric"
          required
          withAsterisk={false}
          value={productor}
          onChange={e => setProductor(e.target.value)}
          placeholder="Ej: 6130"
          className="w-32"
          classNames={{ input: 'font-mono tabular-nums' }}
        />
        <Button type="submit" size="sm" loading={save.isPending} leftSection={<PlugZap className="size-4" />}>
          {status.configured ? 'Actualizar y validar' : 'Validar y guardar'}
        </Button>
      </form>

      <TriunfoPasswordNote>
        Para validarlo se traen las novedades de un día de un productor de tus zonas: tiene que ser el código de un
        productor, no el de un zonal ni el de un organizador (Triunfo los rechaza). Si cambia la contraseña, cargá la
        nueva acá.
      </TriunfoPasswordNote>
    </>
  )
}
