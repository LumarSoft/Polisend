'use client'

import { Select, Text, isOptionsGroup, type OptionsFilter } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { HierarchyPrincipal } from '@/types/api/hierarchy'
import { useActingPrincipal } from '../context/acting-principal-context'
import { useHierarchyPrincipals } from '../hooks/use-hierarchy'
import { useRole } from '../hooks/use-role'
import { useShowHiddenCodes, visibleCodes } from '../hooks/use-hidden-codes'
import { NO_ZONE, codesInScope, noZoneLabel, zoneKeyOf, zonesOf, type NetworkZone, type ZoneKey } from '../lib/network'

const ALL = 'all'

/** An option of a level: its name and a second, quieter line (a code's holder, a principal's zone), also searched. */
interface ComboboxOption {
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
 * One level of the filter: a searchable select with its name at the left ("Zona", "Principal"). Choosing an option
 * always reports it, the one already chosen too, as the searchable list it replaces did.
 */
function LevelSelect({
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  className,
}: {
  label: string
  placeholder: string
  value: string | null
  options: ComboboxOption[]
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
}) {
  const hints = new Map(options.map(option => [option.value, option.hint]))
  const selected = options.find(option => option.value === value) ?? null
  const filter: OptionsFilter = ({ options: items, search }) => {
    const needle = normalize(search.trim())
    if (!needle) return items
    return items.filter(
      item =>
        !isOptionsGroup(item) && normalize(`${item.label} ${hints.get(String(item.value)) ?? ''}`).includes(needle),
    )
  }
  return (
    <Select
      size="sm"
      searchable
      aria-label={selected ? `${label}: ${selected.label}` : label}
      placeholder={placeholder}
      value={value}
      data={options.map(option => ({ value: option.value, label: option.label }))}
      allowDeselect={false}
      onOptionSubmit={onChange}
      disabled={disabled}
      filter={filter}
      nothingFoundMessage="Sin resultados"
      leftSection={
        <Text size="xs" c="dimmed">
          {label}
        </Text>
      }
      leftSectionWidth={label.length * 6.5 + 20}
      leftSectionPointerEvents="none"
      renderOption={({ option }) => {
        const hint = hints.get(option.value)
        return (
          <div className="min-w-0">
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

/** The three levels as plain list filters (network mode): null = every zone, principal or productor. */
export interface NetworkListFilterValue {
  zoneKey: ZoneKey | null
  principalId: number | null
  /** With `expandGroups`: a group of a principal shown as its groups, chosen at the level of a principal. */
  groupId?: number | null
  producerCodeId: number | null
}

export const EMPTY_NETWORK_FILTER: NetworkListFilterValue = { zoneKey: null, principalId: null, producerCodeId: null }

interface WorkModeProps {
  /** Work screens (default): Zona and Principal choose the Owner's acting principal; Productor filters its data. */
  mode?: 'work'
  /**
   * The productor, when the screen keeps it with its own scope (SectionScopeFilter does): otherwise the shared choice
   * of the acting principal, which follows the Owner from tab to tab.
   */
  producerCodeId?: number | null
  onProducerCodeChange?: (id: number | null) => void
  /** Hide the Productor level where the screen's data is not by code. */
  showProducer?: boolean
  /** Inicio: «Todos» at the principal level, the whole chosen zone added up. */
  allowZoneTotal?: boolean
  className?: string
}

interface NetworkModeProps {
  /** "Mi red", "Usuarios", "Consumo de la red": the three levels filter a list of the whole network. */
  mode: 'network'
  value: NetworkListFilterValue
  onChange: (value: NetworkListFilterValue) => void
  /**
   * Mi red and Usuarios: a principal that holds a zone's productores shows as its groups, each one at the level of a
   * principal (its users are SuperAdmins of groups and Admins of one group). Elsewhere (Facturación) such a principal
   * is left out: it has no numbers of its own.
   */
  expandGroups?: boolean
  showProducer?: boolean
  className?: string
}

export type NetworkFilterProps = WorkModeProps | NetworkModeProps

/**
 * The Owner's cascading filter Zona › Principal › Productor (plan §6.2): each level lists only what the one before
 * allows. In work mode it renders only for an Owner (SuperAdmin and Admin keep ScopeFilter); in network mode it works
 * for whoever reaches /hierarchy/principals (Developer, Owner, SuperAdmin).
 */
export function NetworkFilter(props: NetworkFilterProps) {
  return props.mode === 'network' ? <NetworkListFilter {...props} /> : <WorkNetworkFilter {...props} />
}

function zoneOptions(zones: NetworkZone[]): ComboboxOption[] {
  return zones.map(zone => ({
    value: String(zone.key),
    label: zone.name,
    hint: zone.principals.length === 1 ? '1 principal' : `${zone.principals.length} principales`,
  }))
}

/** `principalId` or `principalId:groupId`: the value of a principal-level option of the work filter. */
const principalValue = (principalId: number, groupId: number | null = null) =>
  groupId ? `${principalId}:${groupId}` : String(principalId)

/**
 * The principal level of the Owner's work filter: every principal, and, instead of a principal that holds a zone's
 * productores (`groupsAsPrincipals`), each of its groups (an organizer's principal or an independent productor) at
 * the same level, plus the codes still without a group. By name.
 */
function workPrincipalOptions(principals: HierarchyPrincipal[]): ComboboxOption[] {
  const options = principals.flatMap<ComboboxOption & { sort: string }>(principal => {
    if (!principal.groupsAsPrincipals) {
      return [{ ...principalOptions([principal])[0], sort: principal.name }]
    }
    const groups = (principal.groups ?? []).map(group => {
      const count = principal.codes.filter(code => code.groupId === group.id).length
      return {
        value: principalValue(principal.id, group.id),
        label: group.name,
        hint: count === 1 ? 'Productor independiente' : `${count} productores`,
        sort: group.name,
      }
    })
    const loose = principal.codes.filter(code => !code.groupId).length
    const rest =
      loose > 0 || groups.length === 0
        ? [
            {
              value: principalValue(principal.id),
              label: groups.length ? 'Sin clasificar' : principal.name,
              hint: groups.length
                ? `${loose} productores sin grupo · toda la zona`
                : `${principal.codes.length} productores`,
              sort: '\uffff',
            },
          ]
        : []
    return [...groups, ...rest]
  })
  return options
    .sort((a, b) => a.sort.localeCompare(b.sort, 'es'))
    .map(option => ({ value: option.value, label: option.label, hint: option.hint }))
}

function principalOptions(principals: HierarchyPrincipal[]): ComboboxOption[] {
  return principals.map(principal => ({
    value: String(principal.id),
    label: principal.name,
    hint: [principal.isHome ? 'Tu principal' : null, principal.isActive ? null : 'Inactivo']
      .filter(Boolean)
      .join(' · '),
  }))
}

/** The principal's codes (a chosen group's only); blocked ones only with the preference on (or when already chosen). */
function producerOptions(
  principal: HierarchyPrincipal | null,
  showHidden: boolean,
  chosen: number | null,
  groupId: number | null = null,
): ComboboxOption[] {
  return [
    { value: ALL, label: 'Todos' },
    ...visibleCodes(codesInScope(principal, groupId), showHidden, chosen).map(code => ({
      value: String(code.id),
      label: code.code,
      hint:
        [code.holderName, code.triunfoBlocked ? 'Bloqueado en Triunfo' : null].filter(Boolean).join(' · ') || undefined,
    })),
  ]
}

function parseZoneKey(raw: string): ZoneKey | null {
  if (raw === ALL) return null
  return raw === NO_ZONE ? NO_ZONE : Number(raw)
}

function parseId(raw: string): number | null {
  return raw === ALL ? null : Number(raw)
}

function WorkNetworkFilter({
  producerCodeId,
  onProducerCodeChange,
  showProducer = true,
  allowZoneTotal = false,
  className,
}: Omit<WorkModeProps, 'mode'>) {
  const acting = useActingPrincipal()
  const [showHidden] = useShowHiddenCodes()
  if (!acting.isOwnerSession) return null

  const producer = producerCodeId !== undefined ? producerCodeId : acting.selection.producerCodeId
  const setProducer = onProducerCodeChange ?? acting.selectProducerCode

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)} data-help="filtro-red">
      <LevelSelect
        label="Zona"
        placeholder="Elegí una zona"
        value={acting.selection.zoneKey === null ? null : String(acting.selection.zoneKey)}
        options={zoneOptions(acting.zones)}
        onChange={raw => {
          const key = parseZoneKey(raw)
          if (key !== null) acting.selectZone(key)
        }}
        disabled={acting.isLoading}
        className="w-48"
      />
      <LevelSelect
        label="Principal"
        placeholder="Elegí un principal"
        value={
          acting.selection.principalId === null
            ? allowZoneTotal && typeof acting.zone?.key === 'number'
              ? ALL
              : null
            : principalValue(acting.selection.principalId, acting.selection.groupId ?? null)
        }
        options={[
          ...(allowZoneTotal && typeof acting.zone?.key === 'number'
            ? [{ value: ALL, label: 'Todos', hint: 'Toda la zona sumada' }]
            : []),
          ...workPrincipalOptions(acting.zone?.principals ?? []),
        ]}
        onChange={raw => {
          if (raw === ALL) {
            acting.clearPrincipal()
            return
          }
          const [principalId, groupId] = raw.split(':').map(Number)
          acting.selectGroup(principalId, groupId || null)
        }}
        disabled={acting.isLoading || !acting.zone}
        className="w-64"
      />
      {showProducer && (
        <LevelSelect
          label="Productor"
          placeholder="Todos"
          value={producer === null ? ALL : String(producer)}
          options={producerOptions(acting.principal, showHidden, producer, acting.selection.groupId ?? null)}
          onChange={raw => setProducer(parseId(raw))}
          disabled={!acting.principal}
          className="w-52"
        />
      )}
    </div>
  )
}

function NetworkListFilter({
  value,
  onChange,
  showProducer = true,
  expandGroups = false,
  className,
}: Omit<NetworkModeProps, 'mode'>) {
  const { isDeveloper, isOwner, isSuperAdmin } = useRole()
  const { data: principals = [], isLoading } = useHierarchyPrincipals(isDeveloper || isOwner || isSuperAdmin)
  const [showHidden] = useShowHiddenCodes()
  const zones = zonesOf(principals, noZoneLabel(isDeveloper))
  const zone = zones.find(z => z.key === value.zoneKey) ?? null
  const inZone = zone ? zone.principals : principals
  const principal = inZone.find(p => p.id === value.principalId) ?? null

  const changeZone = (key: ZoneKey | null) => {
    const keeps = principal !== null && (key === null || zoneKeyOf(principal) === key)
    onChange(
      keeps ? { ...value, zoneKey: key } : { zoneKey: key, principalId: null, groupId: null, producerCodeId: null },
    )
  }
  const principalLevel = expandGroups
    ? workPrincipalOptions(inZone)
    : principalOptions(inZone.filter(p => !p.groupsAsPrincipals))

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)} data-help="filtro-red">
      <LevelSelect
        label="Zona"
        placeholder="Todas"
        value={value.zoneKey === null ? ALL : String(value.zoneKey)}
        options={[{ value: ALL, label: 'Todas' }, ...zoneOptions(zones)]}
        onChange={raw => changeZone(parseZoneKey(raw))}
        disabled={isLoading}
        className="w-48"
      />
      <LevelSelect
        label="Principal"
        placeholder="Todos"
        value={value.principalId === null ? ALL : principalValue(value.principalId, value.groupId ?? null)}
        options={[{ value: ALL, label: 'Todos' }, ...principalLevel]}
        onChange={raw => {
          if (raw === ALL) {
            onChange({ ...value, principalId: null, groupId: null, producerCodeId: null })
            return
          }
          const [principalId, groupId] = raw.split(':').map(Number)
          onChange({ ...value, principalId, groupId: groupId || null, producerCodeId: null })
        }}
        disabled={isLoading}
        className="w-64"
      />
      {showProducer && (
        <LevelSelect
          label="Productor"
          placeholder="Todos"
          value={value.producerCodeId === null ? ALL : String(value.producerCodeId)}
          options={producerOptions(principal, showHidden, value.producerCodeId, value.groupId ?? null)}
          onChange={raw => onChange({ ...value, producerCodeId: parseId(raw) })}
          disabled={!principal}
          className="w-52"
        />
      )}
    </div>
  )
}
