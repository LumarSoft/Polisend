'use client'

import { useState, type FormEvent } from 'react'
import { Building2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Paper, Skeleton, Stack, Text, TextInput } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { BotProfile, UpdateBotProfileRequest } from '@/types/api/config'
import { useBotProfile, useUpdateBotProfile } from '../hooks/use-bot-profile'
import { PanelState } from './panel-ui'
import { SuperAdminOnlyNote } from './super-admin-only-note'

type FieldKey = keyof BotProfile

export interface FieldSpec {
  key: FieldKey
  label: string
  placeholder: string
  maxLength: number
  hint?: string
  type?: 'text' | 'email'
}

export interface FieldGroup {
  title: string
  /** Anchor for the assistant's guides: `config-<help>` here, `numero-<help>` in a number's sheet. */
  help?: string
  description: string
  fields: FieldSpec[]
}

/** The organization's profile fields, also used for a number's own data. */
export const BOT_PROFILE_GROUPS: FieldGroup[] = [
  {
    title: 'Cómo se presenta',
    help: 'presentacion',
    description: 'El nombre de la productora con el que el asistente saluda y responde.',
    fields: [
      {
        key: 'orgName',
        label: 'Nombre de la productora',
        placeholder: 'Ej: Seguros Norte',
        maxLength: 120,
        hint: 'Vacío: se usa el nombre de la organización.',
      },
      { key: 'orgShortName', label: 'Sigla', placeholder: 'Ej: SN', maxLength: 30 },
      {
        key: 'orgLegalName',
        label: 'Razón social',
        placeholder: 'Ej: Seguros Norte SRL',
        maxLength: 160,
        hint: 'La que usa la IA para decir para quién trabaja.',
      },
    ],
  },
  {
    title: 'Asistencia y denuncias',
    help: 'asistencia',
    description: 'Los teléfonos que el asistente da cuando piden una grúa o quieren denunciar por teléfono.',
    fields: [
      {
        key: 'towTruckPhone',
        label: 'Grúa / auxilio (24 hs)',
        placeholder: 'Ej: 0800-555-1234',
        maxLength: 40,
        hint: 'Vacío: el asistente dice que está confirmando el número y ofrece un asesor.',
      },
      {
        key: 'claimsPhone',
        label: 'Línea de denuncias',
        placeholder: '0810-666-0302',
        maxLength: 40,
        hint: 'Vacío: la de Triunfo Seguros.',
      },
      {
        key: 'claimsEmail',
        label: 'Correo que recibe cada denuncia nueva',
        placeholder: 'siniestros@tuproductora.com.ar',
        maxLength: 254,
        type: 'email',
      },
    ],
  },
  {
    title: 'Pagos',
    help: 'pagos',
    description: 'Lo que el asistente responde cuando preguntan cómo o dónde pagar una cuota.',
    fields: [
      {
        key: 'cashPaymentPlaces',
        label: 'Dónde se paga en efectivo con el cupón',
        placeholder: 'Rapipago o Pago Fácil',
        maxLength: 200,
        hint: 'Vacío: “Rapipago o Pago Fácil”.',
      },
      {
        key: 'transferAlias',
        label: 'Alias para transferir',
        placeholder: 'Ej: SEGUROS.NORTE.PAGOS',
        maxLength: 60,
        hint: 'Sin alias ni CBU, el asistente dice que la oficina pasa los datos por el chat y le avisa a la oficina.',
      },
      { key: 'transferCbu', label: 'CBU', placeholder: '22 dígitos', maxLength: 30 },
      { key: 'transferHolder', label: 'Titular de la cuenta', placeholder: 'Ej: Seguros Norte SRL', maxLength: 160 },
      { key: 'transferBank', label: 'Banco', placeholder: 'Ej: Banco Macro', maxLength: 80 },
    ],
  },
  {
    title: 'Cotizaciones',
    help: 'cotizaciones',
    description: 'Lo que el asistente agrega al final de cada cotización que manda por WhatsApp.',
    fields: [
      {
        key: 'quoteClosingNote',
        label: 'Mensaje con el que cierra cada cotización',
        placeholder: 'Ej: Un asesor seguro te va a poder mejorar el precio con una bonificación',
        maxLength: 300,
        hint: 'Va como última línea, tal cual lo escribas. Vacío: la cotización termina sin mensaje extra.',
      },
    ],
  },
]

const ALL_FIELDS = BOT_PROFILE_GROUPS.flatMap(g => g.fields.map(f => f.key))

function toDraft(profile: BotProfile): Record<FieldKey, string> {
  return Object.fromEntries(ALL_FIELDS.map(key => [key, profile[key] ?? ''])) as Record<FieldKey, string>
}

function BotProfileForm({ profile, canEdit }: { profile: BotProfile; canEdit: boolean }) {
  const update = useUpdateBotProfile()
  const initial = toDraft(profile)
  const [draft, setDraft] = useState(initial)

  const changes: UpdateBotProfileRequest = Object.fromEntries(
    ALL_FIELDS.filter(key => draft[key].trim() !== initial[key].trim()).map(key => [key, draft[key].trim()]),
  )
  const hasChanges = Object.keys(changes).length > 0

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!hasChanges) return
    update.mutate(changes, {
      onSuccess: () => toast.success('Datos de la productora actualizados'),
      onError: error =>
        toast.error(
          error instanceof ApiError && error.status === 400
            ? `Revisá los datos: ${error.message}`
            : 'No se pudo guardar. Intentá de nuevo.',
        ),
    })
  }

  return (
    <Paper withBorder radius="md" maw={576}>
      <form onSubmit={handleSubmit}>
        <div className="border-b border-line-2 px-4 py-3.5">
          <Group gap={8} wrap="nowrap">
            <Building2 className="size-4 shrink-0 text-ember-2" />
            <Text component="h2" fz={15} fw={600}>
              Datos de la productora
            </Text>
          </Group>
          <Text size="sm" c="dimmed" mt={4}>
            Lo que el asistente le dice a tus clientes y que es propio de tu productora. Los cambios se aplican en el
            próximo mensaje.
          </Text>
        </div>
        <div className="flex flex-col gap-7 p-4">
          {BOT_PROFILE_GROUPS.map(group => (
            <fieldset
              key={group.title}
              data-help={group.help && `config-${group.help}`}
              className="flex flex-col gap-4"
              disabled={!canEdit}
            >
              <div>
                <legend className="text-[14px] font-semibold text-ink">{group.title}</legend>
                <Text size="xs" c="dimmed" mt={2}>
                  {group.description}
                </Text>
              </div>
              {group.fields.map(field => (
                <TextInput
                  key={field.key}
                  id={`profile-${field.key}`}
                  label={field.label}
                  type={field.type ?? 'text'}
                  maxLength={field.maxLength}
                  placeholder={field.placeholder}
                  value={draft[field.key]}
                  onChange={e => setDraft(prev => ({ ...prev, [field.key]: e.target.value }))}
                  inputWrapperOrder={['label', 'input', 'description', 'error']}
                  description={field.hint}
                />
              ))}
            </fieldset>
          ))}
        </div>
        <div className="border-t border-line-2 px-4 py-3">
          {canEdit ? (
            <Button type="submit" disabled={!hasChanges} loading={update.isPending}>
              Guardar cambios
            </Button>
          ) : (
            <SuperAdminOnlyNote />
          )}
        </div>
      </form>
    </Paper>
  )
}

/** Configuración → Asistente: the organization's own name, lines and payment data for the bot. */
export function BotProfileSection({ canEdit }: { canEdit: boolean }) {
  const { data: profile, isError } = useBotProfile()

  if (isError)
    return <PanelState kind="error" title="No se pudieron cargar los datos de la productora." className="max-w-xl" />
  if (!profile)
    return (
      <Paper withBorder radius="md" maw={576} p="md">
        <Stack gap="xs">
          <Skeleton h={20} w={192} radius="sm" />
          <Skeleton h={16} w={288} radius="sm" />
        </Stack>
        <Stack gap="md" mt="lg">
          <Skeleton h={36} radius="sm" />
          <Skeleton h={36} radius="sm" />
        </Stack>
      </Paper>
    )
  return <BotProfileForm key={JSON.stringify(profile)} profile={profile} canEdit={canEdit} />
}
