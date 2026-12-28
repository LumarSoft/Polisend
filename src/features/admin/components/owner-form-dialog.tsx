'use client'

import { useState, type FormEvent } from 'react'
import { Mail, UserCog } from 'lucide-react'
import { toast } from 'sonner'
import {
  Button,
  Checkbox,
  Group,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Tabs,
  Text,
  TextInput,
  type ComboboxItem,
  type ComboboxParsedItem,
  type OptionsFilter,
} from '@mantine/core'
import type { PlatformOwner, PlatformZone } from '@/types/api/platform'
import { useNetworkUsers } from '../hooks/use-hierarchy'
import { useLastPresent } from '../hooks/use-last-present'
import { useOrganizations } from '../hooks/use-organizations'
import { usePlatformOwnerActions } from '../hooks/use-platform-structure'
import { apiErrorMessage } from '../lib/api-error-message'
import { isManagedUser } from '../lib/network-users'
import { roleLabel } from '../lib/roles'
import { Crossfade } from './crossfade'
import { TabsList } from './tabs-list'
import { Modal } from './panel-modal'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/**
 * A searchable Select whose options carry a second, quieter line (a principal's zone, an account's role), searched
 * too: its `data`, `renderOption` and `filter`.
 */
function hintedOptions(options: Array<{ value: string; label: string; hint: string }>) {
  const hints = new Map(options.map(option => [option.value, option.hint]))
  const filter: OptionsFilter = ({ options: items, search }) => {
    const needle = normalize(search.trim())
    if (!needle) return items
    return items.filter(
      (item: ComboboxParsedItem) =>
        'value' in item && normalize(`${item.label} ${hints.get(item.value) ?? ''}`).includes(needle),
    )
  }
  const renderOption = ({ option }: { option: ComboboxItem }) => (
    <div className="flex min-w-0 flex-col">
      <Text size="sm" truncate>
        {option.label}
      </Text>
      {hints.get(option.value) && (
        <Text size="xs" c="dimmed" truncate>
          {hints.get(option.value)}
        </Text>
      )}
    </div>
  )
  return { data: options.map(({ value, label }) => ({ value, label })), filter, renderOption }
}

/** The zones an Owner manages: every zone of the platform, with who has it today. */
export function ZoneChecklist({
  zones,
  value,
  onChange,
  ownerId = null,
}: {
  zones: PlatformZone[]
  value: number[]
  onChange: (ids: number[]) => void
  /** The Owner being edited: its own name is left out of each zone's Owners. */
  ownerId?: number | null
}) {
  if (zones.length === 0) {
    return (
      <Text size="xs" c="dimmed">
        Todavía no hay zonas. Creá una en «Zonas»; sin zonas, el Owner ve solo su principal propio.
      </Text>
    )
  }
  const toggle = (id: number) => onChange(value.includes(id) ? value.filter(z => z !== id) : [...value, id])
  return (
    <Paper withBorder radius="md" p={4}>
      <ScrollArea.Autosize mah={224} type="auto" scrollbarSize={6}>
        <Stack gap={2}>
          {zones.map(zone => {
            const others = zone.owners.filter(owner => owner.id !== ownerId)
            return (
              <Checkbox
                key={zone.id}
                size="xs"
                checked={value.includes(zone.id)}
                onChange={() => toggle(zone.id)}
                className="rounded-sm px-2 py-1.5 hover:bg-secondary/60"
                label={
                  <>
                    <Text size="sm" component="span">
                      {zone.name}
                      {zone.code && (
                        <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{zone.code}</span>
                      )}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {zone.principals.length === 1 ? '1 principal' : `${zone.principals.length} principales`}
                      {others.length > 0 && ` · ya la tiene ${others.map(o => o.name ?? o.email).join(', ')}`}
                    </Text>
                  </>
                }
              />
            )
          })}
        </Stack>
      </ScrollArea.Autosize>
    </Paper>
  )
}

type CreateMode = 'invite' | 'convert'

/** "Nuevo Owner": invite a new person (no password: a mailed link) or convert a SuperAdmin or Admin. */
export function NewOwnerDialog({
  open,
  onOpenChange,
  zones,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  zones: PlatformZone[]
}) {
  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      centered
      size={520}
      title={<Text fw={600}>Nuevo Owner</Text>}
    >
      <Text size="sm" c="dimmed" mb="md">
        Un Owner es el dueño de una red: ve y opera los principales de sus zonas y su principal propio, de a uno, y
        nunca ve importes.
      </Text>
      {open && <NewOwnerForm zones={zones} onDone={() => onOpenChange(false)} />}
    </Modal>
  )
}

function NewOwnerForm({ zones, onDone }: { zones: PlatformZone[]; onDone: () => void }) {
  const { createOwner } = usePlatformOwnerActions()
  const [mode, setMode] = useState<CreateMode>('invite')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [homeId, setHomeId] = useState<number | null>(null)
  const [userId, setUserId] = useState<number | null>(null)
  const [zoneIds, setZoneIds] = useState<number[]>([])
  const [submitted, setSubmitted] = useState(false)

  const { data: organizations = [], isLoading: orgsLoading } = useOrganizations(mode === 'invite')
  const { data: rows = [], isLoading: usersLoading } = useNetworkUsers({}, mode === 'convert')
  const users = rows.filter(isManagedUser)

  const errors =
    mode === 'invite'
      ? {
          name: name.trim() ? null : 'Falta el nombre.',
          email: EMAIL_PATTERN.test(email.trim()) ? null : 'Revisá el correo.',
          home: homeId === null ? 'Elegí su principal propio.' : null,
        }
      : { user: userId === null ? 'Elegí la cuenta que pasa a ser Owner.' : null }
  const invalid = Object.values(errors).some(Boolean)
  const show = (message: string | null | undefined) => (submitted && message ? message : null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (invalid) return
    const data =
      mode === 'invite'
        ? { name: name.trim(), email: email.trim(), homeProducerId: homeId as number, zoneIds }
        : { existingUserId: userId as number, zoneIds }
    createOwner.mutate(data, {
      onSuccess: owner => {
        toast.success(
          owner.invitationSent
            ? `Le enviamos una invitación a ${owner.email} para que elija su contraseña`
            : `${owner.name ?? owner.email} ahora es Owner`,
        )
        onDone()
      },
      onError: error => toast.error(apiErrorMessage(error, 'No se pudo crear el Owner.')),
    })
  }

  const homeOptions = hintedOptions(
    organizations.map(org => ({ value: String(org.id), label: org.name, hint: org.zone?.name ?? 'Sin zona' })),
  )
  const userOptions = hintedOptions(
    users.map(user => ({
      value: String(user.id),
      label: user.name ? `${user.name} · ${user.email}` : user.email,
      hint: `${roleLabel(user.role)} de ${user.principal.name}`,
    })),
  )

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="md">
        <Tabs
          value={mode}
          onChange={value => {
            if (!value) return
            setMode(value as CreateMode)
            setSubmitted(false)
          }}
        >
          <TabsList grow>
            <Tabs.Tab value="invite" leftSection={<Mail className="size-3.5" />}>
              Invitar a una persona
            </Tabs.Tab>
            <Tabs.Tab value="convert" leftSection={<UserCog className="size-3.5" />}>
              Convertir un usuario existente
            </Tabs.Tab>
          </TabsList>
        </Tabs>

        <Crossfade swapKey={mode}>
          {mode === 'invite' ? (
            <Stack gap="md">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  id="owner-name"
                  label="Nombre"
                  maxLength={80}
                  value={name}
                  onChange={event => setName(event.currentTarget.value)}
                  data-autofocus
                  error={show(errors.name)}
                />
                <TextInput
                  id="owner-email"
                  label="Correo"
                  type="email"
                  value={email}
                  onChange={event => setEmail(event.currentTarget.value)}
                  placeholder="persona@empresa.com"
                  error={show(errors.email)}
                />
              </div>
              <Select
                label="Principal propio"
                placeholder={orgsLoading ? 'Cargando…' : 'Elegí un principal'}
                searchable
                nothingFoundMessage="Sin resultados"
                allowDeselect={false}
                value={homeId === null ? null : String(homeId)}
                {...homeOptions}
                onChange={value => value !== null && setHomeId(Number(value))}
                disabled={orgsLoading}
                description="Su organización: la ve aunque no esté en una de sus zonas."
                inputWrapperOrder={['label', 'input', 'description', 'error']}
                error={show(errors.home)}
              />
              <Paper radius="md" px="sm" py={8} className="bg-secondary/50">
                <Group gap={6} align="flex-start" wrap="nowrap">
                  <Mail className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <Text size="xs">
                    No elegís contraseña: le llega una invitación a su correo para que elija la suya (vence en 72
                    horas). Los principales que va a ver reciben un aviso.
                  </Text>
                </Group>
              </Paper>
            </Stack>
          ) : (
            <Stack gap="md">
              <Select
                label="Cuenta"
                placeholder={usersLoading ? 'Cargando…' : 'Elegí un SuperAdmin o un Admin'}
                searchable
                nothingFoundMessage="Sin resultados"
                allowDeselect={false}
                value={userId === null ? null : String(userId)}
                {...userOptions}
                onChange={value => value !== null && setUserId(Number(value))}
                disabled={usersLoading}
                error={show(errors.user)}
              />
              <Paper radius="md" px="sm" py={8} className="bg-secondary/50">
                <Text size="xs">
                  Conserva su contraseña y su organización como principal propio, y deja de tener códigos asignados:
                  como Owner ve todos los de sus principales.
                </Text>
              </Paper>
            </Stack>
          )}
        </Crossfade>

        <Stack gap={6}>
          <Text size="sm" fw={500}>
            Zonas
          </Text>
          <ZoneChecklist zones={zones} value={zoneIds} onChange={setZoneIds} />
        </Stack>

        <Group justify="flex-end" gap="xs" mt="xs">
          <Button type="button" variant="default" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" loading={createOwner.isPending}>
            {mode === 'invite' ? 'Enviar invitación' : 'Convertir en Owner'}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

/** Rename an Owner and replace its zones. Its e-mail and password are its own: the platform sends a link instead. */
export function EditOwnerDialog({
  owner,
  onOpenChange,
  zones,
}: {
  owner: PlatformOwner | null
  onOpenChange: (open: boolean) => void
  zones: PlatformZone[]
}) {
  const shown = useLastPresent(owner)
  return (
    <Modal
      opened={owner !== null}
      onClose={() => onOpenChange(false)}
      centered
      size={480}
      title={<Text fw={600}>Editar Owner</Text>}
    >
      <Text size="sm" c="dimmed" mb="md">
        Su nombre y las zonas que maneja.
      </Text>
      {shown && <EditOwnerForm owner={shown} zones={zones} onDone={() => onOpenChange(false)} />}
    </Modal>
  )
}

function EditOwnerForm({ owner, zones, onDone }: { owner: PlatformOwner; zones: PlatformZone[]; onDone: () => void }) {
  const { updateOwner } = usePlatformOwnerActions()
  const [name, setName] = useState(owner.name ?? '')
  const [zoneIds, setZoneIds] = useState<number[]>(owner.zones.map(zone => zone.id))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    updateOwner.mutate(
      { id: owner.id, data: { name: name.trim(), zoneIds } },
      {
        onSuccess: () => {
          toast.success('Owner actualizado')
          onDone()
        },
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo guardar el Owner.')),
      },
    )
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        <TextInput
          id="edit-owner-name"
          label="Nombre"
          required
          withAsterisk={false}
          maxLength={80}
          value={name}
          onChange={event => setName(event.currentTarget.value)}
        />
        <Stack gap={2}>
          <Text size="sm" fw={500}>
            Correo
          </Text>
          <Text size="sm">{owner.email}</Text>
          <Text size="xs" c="dimmed">
            El correo y la contraseña son de la persona: si perdió el acceso, mandale un enlace para elegir contraseña.
          </Text>
        </Stack>
        <Stack gap={6}>
          <Text size="sm" fw={500}>
            Zonas
          </Text>
          <ZoneChecklist zones={zones} value={zoneIds} onChange={setZoneIds} ownerId={owner.id} />
          <Text size="xs" c="dimmed">
            Su principal propio ({owner.home.name}) lo sigue viendo siempre. Los principales que empiece a ver reciben
            un aviso.
          </Text>
        </Stack>
        <Group justify="flex-end" gap="xs" mt="xs">
          <Button type="button" variant="default" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" loading={updateOwner.isPending}>
            Guardar
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
