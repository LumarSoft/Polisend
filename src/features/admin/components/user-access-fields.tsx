'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Building2, Check, Plus, Search, ShieldCheck, UserRound, X } from 'lucide-react'
import {
  ActionIcon,
  Anchor,
  Badge,
  Button,
  Checkbox,
  Paper,
  SegmentedControl,
  Select,
  Text,
  TextInput,
  UnstyledButton,
  type ComboboxItem,
  type ComboboxParsedItem,
  type OptionsFilter,
} from '@mantine/core'
import { cn } from '@/lib/utils'
import type { NetworkUserRole, Zone } from '@/types/api/hierarchy'
import type { CodeOption, NewPrincipalDraft } from '../hooks/use-network-user-form'
import { newCodeRow } from '../hooks/use-network-user-form'
import { NO_ZONE, type ZoneKey } from '../lib/network'
import { choiceValue, groupChoices, type FormPrincipal, type FormZone, type GroupChoice } from '../lib/network-users'
import { CODE_HINT, isValidCode } from '../lib/producer-code'
import { ROLES } from '../lib/roles'

/** The pieces of the user form that say what an account reaches: its role, its principal and its codes (plan §6.3). */

/** An option of OptionSelect: `hint` is a second, quieter line (a code's holder, a principal's zone), also searched. */
export interface SelectOption {
  value: string
  label: string
  hint?: string
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/**
 * A searchable select whose options carry a hint line (searched too). `inline` puts the label at the left inside the
 * field (filter bars); otherwise it goes above (forms). Choosing an option always reports it, the chosen one too.
 */
export function OptionSelect({
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  emptyText = 'Sin resultados',
  inline = false,
  className,
}: {
  label: string
  placeholder: string
  value: string | null
  options: SelectOption[]
  onChange: (value: string) => void
  disabled?: boolean
  emptyText?: string
  inline?: boolean
  className?: string
}) {
  const hints = new Map(options.map(option => [option.value, option.hint]))
  const selected = options.find(option => option.value === value) ?? null
  const filter: OptionsFilter = ({ options: items, search }) => {
    const needle = normalize(search.trim())
    if (!needle) return items
    return items.filter(
      (item: ComboboxParsedItem) =>
        'value' in item && normalize(`${item.label} ${hints.get(item.value) ?? ''}`).includes(needle),
    )
  }
  return (
    <Select
      size="sm"
      searchable
      label={inline ? undefined : label}
      aria-label={inline ? (selected ? `${label}: ${selected.label}` : label) : undefined}
      placeholder={placeholder}
      value={value}
      data={options.map(option => ({ value: option.value, label: option.label }))}
      allowDeselect={false}
      onOptionSubmit={onChange}
      disabled={disabled}
      filter={filter}
      nothingFoundMessage={emptyText}
      maxDropdownHeight={256}
      leftSection={
        inline ? (
          <Text size="xs" c="dimmed">
            {label}
          </Text>
        ) : undefined
      }
      leftSectionWidth={inline ? label.length * 6.5 + 20 : undefined}
      leftSectionPointerEvents="none"
      renderOption={({ option }: { option: ComboboxItem }) => {
        const hint = hints.get(option.value)
        return (
          <div className="flex min-w-0 flex-col">
            <Text size="sm" truncate>
              {option.label}
            </Text>
            {hint && (
              <Text size="xs" c="dimmed" truncate>
                {hint}
              </Text>
            )}
          </div>
        )
      }}
      classNames={{ dropdown: 'min-w-60' }}
      className={className}
    />
  )
}

const ROLE_CARDS: Array<{ role: NetworkUserRole; title: string; text: string; icon: typeof ShieldCheck }> = [
  {
    role: ROLES.superAdmin,
    title: 'SuperAdmin',
    text: 'Administra un principal, ve todos sus códigos y sus usuarios.',
    icon: ShieldCheck,
  },
  {
    role: ROLES.admin,
    title: 'Admin',
    text: 'Opera uno o más productores, ve solo los códigos que le asignes.',
    icon: UserRound,
  },
]

export function RoleCards({
  value,
  onChange,
  disabledNote,
}: {
  value: NetworkUserRole
  onChange: (role: NetworkUserRole) => void
  /** Set when the role cannot change (one's own): the reason, shown under the cards. */
  disabledNote?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Rol" className="grid gap-2 sm:grid-cols-2">
        {ROLE_CARDS.map(card => {
          const selected = value === card.role
          const Icon = card.icon
          return (
            <UnstyledButton
              key={card.role}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={!!disabledNote}
              onClick={() => onChange(card.role)}
              className={cn(
                'flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                selected ? 'border-ember-ring bg-ember-soft' : 'border-line-2 bg-card hover:bg-secondary/60',
              )}
            >
              <Icon className={cn('mt-0.5 size-4 shrink-0', selected ? 'text-ember-2' : 'text-muted-foreground')} />
              <span className="flex flex-col gap-0.5">
                <Text component="span" size="sm" fw={500}>
                  {card.title}
                </Text>
                <Text component="span" size="xs" c="dimmed" lh={1.4}>
                  {card.text}
                </Text>
              </span>
            </UnstyledButton>
          )
        })}
      </div>
      {disabledNote && (
        <Text size="xs" c="dimmed">
          {disabledNote}
        </Text>
      )}
    </div>
  )
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('es-AR')} ${n === 1 ? one : many}`

/**
 * The principals of a zone at the level of a principal: each one, and, instead of one that holds the zone's productores,
 * each of its groups (an organizer's principal or an independent productor) and its codes without a group. By name.
 */
function principalOptions(principals: FormPrincipal[], withUngrouped: boolean): SelectOption[] {
  const options = principals.flatMap<SelectOption & { sort: string }>(principal => {
    if (!principal.groupsAsPrincipals) {
      const hint = [
        principal.isHome ? 'Tu principal' : null,
        principal.accounts === 0 ? 'Sin usuarios' : null,
        principal.isActive ? null : 'Inactivo',
      ]
        .filter(Boolean)
        .join(' · ')
      return [{ value: String(principal.id), label: principal.name, hint: hint || undefined, sort: principal.name }]
    }
    // The codes without a group are an Admin's choice only: a SuperAdmin is of groups.
    return groupChoices(principal)
      .filter(group => withUngrouped || group.groupId !== null)
      .map(group => ({
        value: choiceValue(principal.id, group.groupId),
        label: group.name,
        hint:
          group.groupId === null && principal.groups.length > 0
            ? `${plural(group.codes, 'productor', 'productores')} sin grupo`
            : group.codes === 1
              ? 'Productor independiente'
              : plural(group.codes, 'productor', 'productores'),
        // The codes without a group go last.
        sort: group.groupId === null && principal.groups.length > 0 ? '￿' : group.name,
      }))
  })
  return options
    .sort((a, b) => a.sort.localeCompare(b.sort, 'es'))
    .map(({ value, label, hint }) => ({ value, label, hint }))
}

/** "Zona": the first choice of the user form; the principals list only those of the zone. */
export function ZonePicker({
  zones,
  value,
  onChange,
}: {
  zones: FormZone[]
  value: ZoneKey | null
  onChange: (key: ZoneKey) => void
}) {
  return (
    <OptionSelect
      label="Zona"
      placeholder="Elegí una zona"
      emptyText="No hay zonas"
      value={value === null ? null : String(value)}
      options={zones.map(zone => ({
        value: String(zone.key),
        label: zone.name,
        hint: plural(zone.principals, 'principal', 'principales'),
      }))}
      onChange={raw => onChange(raw === NO_ZONE ? NO_ZONE : Number(raw))}
      className="w-full"
    />
  )
}

export function PrincipalPicker({
  principals,
  value,
  onChange,
  label = 'Principal',
  disabled = false,
  emptyText = 'No hay principales en esta zona',
  withUngrouped = true,
}: {
  /** The zone's principals; one that holds the zone's productores is offered as its groups. */
  principals: FormPrincipal[]
  /** Offer a zone's codes without a group («Sin clasificar»): to an Admin, never to a SuperAdmin of groups. */
  withUngrouped?: boolean
  /** `principalId` or `principalId:groupId`. */
  value: string | null
  onChange: (value: string) => void
  label?: string
  /** No zone chosen yet. */
  disabled?: boolean
  emptyText?: string
}) {
  return (
    <OptionSelect
      label={label}
      placeholder={disabled ? 'Elegí primero la zona' : 'Elegí un principal'}
      emptyText={emptyText}
      value={value}
      options={principalOptions(principals, withUngrouped)}
      onChange={onChange}
      disabled={disabled}
      className="w-full"
    />
  )
}

/** A principal that cannot change (a SuperAdmin's own, or an existing user's). */
export function FixedPrincipal({
  principal,
  name,
  note,
}: {
  principal: FormPrincipal | null
  /** What to call it, when not its own name (a zone's productores go by their groups). */
  name?: string
  note?: string
}) {
  return (
    <Paper withBorder radius="md" px="sm" py={10} className="flex items-center gap-2.5 bg-secondary/40">
      <Building2 className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <Text size="sm" fw={500} truncate>
          {name || principal?.name || '…'}
        </Text>
        {(principal?.zoneName || note) && (
          <Text size="xs" c="dimmed">
            {[principal?.zoneName, note].filter(Boolean).join(' · ')}
          </Text>
        )}
      </div>
    </Paper>
  )
}

export function PrincipalModeSwitch({
  value,
  onChange,
}: {
  value: 'existing' | 'new'
  onChange: (value: 'existing' | 'new') => void
}) {
  return (
    <SegmentedControl
      aria-label="Principal"
      size="sm"
      radius="md"
      value={value}
      onChange={next => onChange(next as 'existing' | 'new')}
      data={[
        { value: 'existing', label: 'Principal existente' },
        {
          value: 'new',
          label: (
            <span className="inline-flex items-center gap-1">
              <Plus className="size-3.5" /> Nuevo principal
            </span>
          ),
        },
      ]}
      className="w-fit"
    />
  )
}

const NO_ZONE_VALUE = 'none'

/** "+ Nuevo principal": zona, nombre, código master y códigos con titular (POST /hierarchy/users `newPrincipal`). */
export function NewPrincipalFields({
  draft,
  onChange,
  zones,
  zoneRequired,
}: {
  draft: NewPrincipalDraft
  onChange: (draft: NewPrincipalDraft) => void
  zones: Zone[]
  /** The Owner puts it in one of its zones; the Developer may leave it out of every zone. */
  zoneRequired: boolean
}) {
  const zoneOptions: SelectOption[] = [
    ...(zoneRequired ? [] : [{ value: NO_ZONE_VALUE, label: 'Sin zona' }]),
    ...zones.map(zone => ({ value: String(zone.id), label: zone.name, hint: zone.code ?? undefined })),
  ]
  const setRow = (key: string, changes: Partial<{ code: string; holderName: string }>) =>
    onChange({ ...draft, codes: draft.codes.map(row => (row.key === key ? { ...row, ...changes } : row)) })
  const masterInvalid = draft.masterCode.trim() !== '' && !isValidCode(draft.masterCode)

  return (
    <Paper withBorder radius="md" p="md" className="flex flex-col gap-4">
      {zoneRequired && zones.length === 0 ? (
        <Text size="sm" c="dimmed">
          Todavía no tenés zonas: creá una en Mi red antes de dar de alta un principal.
        </Text>
      ) : (
        <OptionSelect
          label="Zona"
          placeholder={zoneRequired ? 'Elegí una zona' : 'Sin zona'}
          value={draft.zoneId === null ? (zoneRequired ? null : NO_ZONE_VALUE) : String(draft.zoneId)}
          options={zoneOptions}
          onChange={raw => onChange({ ...draft, zoneId: raw === NO_ZONE_VALUE ? null : Number(raw) })}
          className="w-full"
        />
      )}
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <TextInput
          id="new-principal-name"
          label="Nombre del principal"
          maxLength={120}
          placeholder="Broker del Litoral S.R.L."
          value={draft.name}
          onChange={e => onChange({ ...draft, name: e.target.value })}
        />
        <TextInput
          id="new-principal-master"
          label="Código master"
          maxLength={20}
          placeholder="11425"
          error={masterInvalid}
          classNames={{ input: 'font-mono tabular-nums' }}
          value={draft.masterCode}
          onChange={e => onChange({ ...draft, masterCode: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Text size="sm" fw={500}>
          Productores{' '}
          <Text span c="dimmed" inherit fw={400}>
            (otros códigos, con su titular)
          </Text>
        </Text>
        {draft.codes.map(row => (
          <div key={row.key} className="flex items-center gap-2">
            <TextInput
              aria-label="Código"
              maxLength={20}
              placeholder="14831"
              error={row.code.trim() !== '' && !isValidCode(row.code)}
              classNames={{ input: 'font-mono tabular-nums' }}
              className="w-32"
              value={row.code}
              onChange={e => setRow(row.key, { code: e.target.value })}
            />
            <TextInput
              aria-label="Titular"
              maxLength={120}
              placeholder="Titular (como figura en Triunfo)"
              className="flex-1"
              value={row.holderName}
              onChange={e => setRow(row.key, { holderName: e.target.value })}
            />
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              aria-label="Quitar código"
              onClick={() => onChange({ ...draft, codes: draft.codes.filter(r => r.key !== row.key) })}
            >
              <X className="size-4" />
            </ActionIcon>
          </div>
        ))}
        <Button
          type="button"
          variant="default"
          size="xs"
          className="w-fit"
          leftSection={<Plus className="size-3.5" />}
          onClick={() => onChange({ ...draft, codes: [...draft.codes, newCodeRow()] })}
        >
          Agregar código
        </Button>
        <Text size="xs" c="dimmed">
          {CODE_HINT} El master queda a nombre del principal.
        </Text>
      </div>
    </Paper>
  )
}

function CodeChip({ code, holderName }: { code: string; holderName?: string | null }) {
  return (
    <Badge variant="default" size="md" radius="sm" tt="none" fw={400} maw="100%">
      <span className="font-mono font-medium tabular-nums">{code}</span>
      {holderName && <span className="text-muted-foreground"> · {holderName}</span>}
    </Badge>
  )
}

/** What a SuperAdmin will see: every active code of its principal, read only. */
export function PrincipalCodesPreview({
  codes,
  editCodes,
}: {
  codes: Array<{ code: string; holderName?: string | null }>
  /** "Editar códigos del principal": a link or an action, where the caller may do it. */
  editCodes?: { href: string } | { onClick: () => void }
}) {
  return (
    <Paper withBorder radius="md" p="sm" className="flex flex-col gap-2 bg-secondary/30">
      <Text size="sm" fw={500}>
        Códigos que va a ver
      </Text>
      {codes.length === 0 ? (
        <Text size="xs" c="dimmed">
          Todavía no tiene códigos.
        </Text>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {codes.map(code => (
            <CodeChip key={code.code} code={code.code} holderName={code.holderName} />
          ))}
        </div>
      )}
      <Text size="xs" c="dimmed">
        Son los códigos del principal: los ven todos sus SuperAdmin.
        {editCodes && ' '}
        {editCodes &&
          ('href' in editCodes ? (
            <Anchor component={Link} href={editCodes.href} inherit fw={500}>
              Editar códigos del principal
            </Anchor>
          ) : (
            <Anchor component="button" type="button" onClick={editCodes.onClick} inherit fw={500}>
              Editar códigos del principal
            </Anchor>
          ))}
      </Text>
    </Paper>
  )
}

/** The scrolling box of checkboxes of GroupsPicker and CodesPicker. */
function CheckList({ children }: { children: ReactNode }) {
  return <div className="max-h-52 overflow-y-auto rounded-md border border-line-2 p-1">{children}</div>
}

const CHECK_ROW = {
  root: 'rounded px-1.5 py-1.5 hover:bg-secondary',
  body: 'items-center',
  label: 'cursor-pointer text-[13px]',
}

function SearchBox({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <TextInput
      size="sm"
      placeholder={placeholder}
      leftSection={<Search className="size-4" />}
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  )
}

/**
 * "Principales que administra": the groups of a zone's productores a SuperAdmin of groups works, with a search box. It
 * sees every productor of them, also those moved into one later.
 */
export function GroupsPicker({
  options,
  selected,
  onToggle,
}: {
  options: GroupChoice[]
  selected: number[]
  onToggle: (id: number) => void
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const visible = needle ? options.filter(option => option.name.toLowerCase().includes(needle)) : options
  return (
    <div className="flex flex-col gap-2">
      {options.length > 6 && <SearchBox placeholder="Buscar principal…" value={query} onChange={setQuery} />}
      <CheckList>
        {visible.length === 0 && (
          <Text size="sm" c="dimmed" px={6} py={8}>
            Ningún principal coincide.
          </Text>
        )}
        {visible.map(option =>
          option.groupId === null ? null : (
            <Checkbox
              key={option.groupId}
              size="xs"
              classNames={CHECK_ROW}
              checked={selected.includes(option.groupId)}
              onChange={() => onToggle(option.groupId as number)}
              label={
                <>
                  <span className="font-medium">{option.name}</span>
                  <span className="text-muted-foreground">
                    {' '}
                    ·{' '}
                    {option.codes === 1 ? 'Productor independiente' : plural(option.codes, 'productor', 'productores')}
                  </span>
                </>
              }
            />
          ),
        )}
      </CheckList>
    </div>
  )
}

/** "Códigos que ve": the Admin's codes, with a search box and "+ Crear código" (single code endpoint, left checked). */
export function CodesPicker({
  options,
  selected,
  onToggle,
  onCreate,
  creating,
  canCreate,
}: {
  options: CodeOption[]
  selected: number[]
  onToggle: (id: number) => void
  /** Resolves to an error message, or null when the code was created (and checked). */
  onCreate: (code: string, holderName: string) => Promise<string | null>
  creating: boolean
  canCreate: boolean
}) {
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState('')
  const [holderName, setHolderName] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)

  const needle = query.trim().toLowerCase()
  const visible = needle
    ? options.filter(option => `${option.code} ${option.holderName ?? ''}`.toLowerCase().includes(needle))
    : options

  const create = async () => {
    if (!isValidCode(code)) {
      setCreateError(CODE_HINT)
      return
    }
    const error = await onCreate(code, holderName)
    setCreateError(error)
    if (!error) {
      setCode('')
      setHolderName('')
      setAdding(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {options.length > 6 && <SearchBox placeholder="Buscar código o titular…" value={query} onChange={setQuery} />}
      <CheckList>
        {options.length === 0 && (
          <Text size="sm" c="dimmed" px={6} py={8}>
            Este principal todavía no tiene códigos.
          </Text>
        )}
        {options.length > 0 && visible.length === 0 && (
          <Text size="sm" c="dimmed" px={6} py={8}>
            Ningún código coincide.
          </Text>
        )}
        {visible.map(option => (
          <Checkbox
            key={option.id}
            size="xs"
            classNames={CHECK_ROW}
            checked={selected.includes(option.id)}
            onChange={() => onToggle(option.id)}
            label={
              <>
                <span className="font-mono font-medium tabular-nums">{option.code}</span>
                {option.holderName && <span className="text-muted-foreground"> · {option.holderName}</span>}
                {option.isMaster && <span className="text-muted-foreground"> · master</span>}
                {!option.isActive && <span className="text-amber-700 dark:text-amber"> · inactivo</span>}
              </>
            }
          />
        ))}
      </CheckList>

      {canCreate &&
        (adding ? (
          <div className="flex flex-col gap-2 rounded-md border border-dashed border-line-2 p-2.5">
            <div className="flex flex-wrap gap-2">
              <TextInput
                aria-label="Código nuevo"
                autoFocus
                maxLength={20}
                placeholder="Código"
                classNames={{ input: 'font-mono tabular-nums' }}
                className="w-32"
                value={code}
                onChange={e => setCode(e.target.value)}
              />
              <TextInput
                aria-label="Titular del código nuevo"
                maxLength={120}
                placeholder="Titular (como figura en Triunfo)"
                className="min-w-40 flex-1"
                value={holderName}
                onChange={e => setHolderName(e.target.value)}
              />
            </div>
            {createError && (
              <Text size="xs" c="red">
                {createError}
              </Text>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="subtle"
                color="gray"
                size="xs"
                onClick={() => {
                  setAdding(false)
                  setCreateError(null)
                }}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="xs"
                loading={creating}
                disabled={!code.trim()}
                leftSection={<Check className="size-3.5" />}
                onClick={() => void create()}
              >
                Crear y marcar
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="default"
            size="xs"
            className="w-fit"
            leftSection={<Plus className="size-3.5" />}
            onClick={() => setAdding(true)}
          >
            Crear código
          </Button>
        ))}
    </div>
  )
}
