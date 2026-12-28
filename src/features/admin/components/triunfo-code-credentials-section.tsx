'use client'

import { useState, type FormEvent } from 'react'
import { CheckCircle2, KeyRound, PlugZap } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Paper, PasswordInput, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { CodeTriunfoCredentialStatus } from '@/types/api/triunfo'
import {
  useRemoveCodeTriunfoCredential,
  useSaveCodeTriunfoCredential,
  useTriunfoCodeCredentials,
} from '../hooks/use-triunfo-access'
import { md5Hex } from '../lib/md5'
import { TriunfoPasswordNote } from './triunfo-credential-form'
import { PanelState } from './panel-ui'
import { Modal } from './panel-modal'

const errorMessage = (error: Error) =>
  error instanceof ApiError ? error.message : 'No se pudo guardar. Intentá de nuevo.'

/**
 * Each productor code's own TriunfoNet user: its token quotes from the numbers the code is responsible for and
 * downloads the documents of its policies. A code without one uses its principal's access. The SuperAdmin (and an
 * Owner in the principal) sees every code; an Admin only its own.
 */
export function TriunfoCodeCredentialsSection({ manager }: { manager: boolean }) {
  const { data: codes, isLoading, isError } = useTriunfoCodeCredentials(true)
  const [editing, setEditing] = useState<CodeTriunfoCredentialStatus | null>(null)

  return (
    <Paper withBorder radius="md" p="md" className="max-w-3xl">
      <Text component="h2" fz={14} fw={600}>
        Usuario de TriunfoNet por productor
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        {manager
          ? 'Cada productor puede cargar su propio usuario de TriunfoNet en su código. Con él se cotiza desde los números de los que es responsable y se bajan los documentos de sus pólizas. Un código sin usuario propio usa el acceso del principal.'
          : 'Cargá tu usuario de TriunfoNet en tu código: con él se cotiza desde tu número y se bajan los documentos de tus pólizas. Sin usuario propio se usa el acceso del principal.'}
      </Text>
      <div className="mt-4">
        {isLoading && <PanelState kind="loading" bare />}
        {isError && <PanelState kind="error" title="No se pudieron cargar los códigos." bare />}
        {codes && codes.length === 0 && (
          <Text fz={13} c="dimmed">
            No tenés códigos de productor asignados.
          </Text>
        )}
        {codes && codes.length > 0 && (
          <ul className="divide-y divide-line-2 overflow-hidden rounded-md border border-line-2">
            {codes.map(code => (
              <li key={code.producerCodeId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
                <div className="min-w-[160px] flex-1">
                  <Text size="sm" fw={500}>
                    <span className="font-mono tabular-nums">{code.code}</span>
                    {!code.isActive && (
                      <Text span fz={11} c="dimmed" ml={8} fw={400}>
                        (inactivo)
                      </Text>
                    )}
                  </Text>
                  {code.holderName && (
                    <Text fz={12} c="dimmed">
                      {code.holderName}
                    </Text>
                  )}
                </div>
                <CodeStatus code={code} />
                <Button
                  type="button"
                  variant="default"
                  size="xs"
                  onClick={() => setEditing(code)}
                  leftSection={<KeyRound className="size-3.5" />}
                >
                  {code.configured ? 'Cambiar' : 'Cargar'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && <CodeCredentialDialog key={editing.producerCodeId} code={editing} onDone={() => setEditing(null)} />}
    </Paper>
  )
}

function CodeStatus({ code }: { code: CodeTriunfoCredentialStatus }) {
  if (!code.configured) {
    return (
      <Text fz={12} c="dimmed">
        Usa el acceso del principal
      </Text>
    )
  }
  const when = code.verifiedAt ? new Date(code.verifiedAt).toLocaleDateString('es-AR') : null
  return (
    <Group gap={6} wrap="nowrap">
      <Text c="green" component="span" className="flex shrink-0">
        <CheckCircle2 className="size-3.5" />
      </Text>
      <Text fz={12} c="dimmed">
        Usuario {code.username}
        {when ? ` · validado el ${when}` : ''}
      </Text>
    </Group>
  )
}

/** Loads or replaces one code's user; Triunfo is asked for a token with the code itself before saving it. */
function CodeCredentialDialog({ code, onDone }: { code: CodeTriunfoCredentialStatus; onDone: () => void }) {
  const save = useSaveCodeTriunfoCredential()
  const remove = useRemoveCodeTriunfoCredential()
  const [username, setUsername] = useState(code.username ?? '')
  const [password, setPassword] = useState('')
  const busy = save.isPending || remove.isPending

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { producerCodeId: code.producerCodeId, data: { username: username.trim(), password: md5Hex(password) } },
      {
        onSuccess: () => {
          toast.success(`Triunfo aceptó el usuario del productor ${code.code}`)
          onDone()
        },
        onError: error => toast.error(errorMessage(error)),
      },
    )
  }

  const removeIt = () =>
    remove.mutate(code.producerCodeId, {
      onSuccess: () => {
        toast.success(`El productor ${code.code} vuelve a usar el acceso del principal`)
        onDone()
      },
      onError: error => toast.error(errorMessage(error)),
    })

  return (
    <Modal
      opened
      onClose={onDone}
      centered
      size={512}
      title={
        <Text fw={600}>
          Usuario de TriunfoNet del productor <span className="font-mono tabular-nums">{code.code}</span>
        </Text>
      }
    >
      <Text size="sm" c="dimmed" mb="md">
        {code.holderName ? `${code.holderName}. ` : ''}Se valida pidiéndole a Triunfo un permiso con este código.
      </Text>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <TextInput
          id="code-triunfo-usuario"
          label="Usuario de TriunfoNet"
          size="sm"
          required
          withAsterisk={false}
          autoComplete="off"
          value={username}
          onChange={e => setUsername(e.target.value)}
        />
        <PasswordInput
          id="code-triunfo-password"
          label="Contraseña de TriunfoNet"
          size="sm"
          required
          withAsterisk={false}
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        <TriunfoPasswordNote>
          Son el usuario y la contraseña con los que este productor entra a TriunfoNet: escribila tal cual, sin
          convertirla.
        </TriunfoPasswordNote>
        <Group justify="flex-end" gap="xs">
          {code.configured && (
            <Button type="button" variant="subtle" color="gray" size="sm" disabled={busy} onClick={removeIt}>
              Quitar y usar el del principal
            </Button>
          )}
          <Button
            type="submit"
            size="sm"
            disabled={busy && !save.isPending}
            loading={save.isPending}
            leftSection={<PlugZap className="size-4" />}
          >
            {code.configured ? 'Reemplazar y validar' : 'Validar y guardar'}
          </Button>
        </Group>
      </form>
    </Modal>
  )
}
