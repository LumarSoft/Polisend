'use client'

import { Fragment, useState } from 'react'
import { Lock, MessageSquare, Megaphone, Network, Pencil, Phone, Receipt, Search, Coins } from 'lucide-react'
import {
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Paper,
  Popover,
  Progress,
  Select,
  Skeleton,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import type { NetworkUsage, NetworkUsageNumber, NetworkUsagePrincipal, NetworkUsageTotals } from '@/types/api/hierarchy'
import { usePrincipalBillingOverview } from '../hooks/use-billing'
import { useHierarchyPrincipals, useNetworkUsage } from '../hooks/use-hierarchy'
import { useRole } from '../hooks/use-role'
import { NO_ZONE, noZoneLabel, type ZoneKey } from '../lib/network'
import { numberLabel } from '../lib/number-label'
import { tokens } from '../lib/tokens'
import { PlanSelect } from './billing-number-parts'
import { HEAD_ROW, int, MonthPicker, NUM, thisMonth, TokensHint } from './billing-ui'
import { NetworkFilter, type NetworkListFilterValue } from './network-filter'
import { Crossfade, listState } from './crossfade'
import { PageContainer, PageHeader, PanelState, StatStrip } from './panel-ui'
import { choice, flag } from '../lib/address-params'
import { useAddressFilters } from '../hooks/use-address'
import { useMonthFilter } from '../hooks/use-month-filter'
import { useNetworkListFilter } from '../hooks/use-network-list-filter'

interface UsageGroup {
  key: ZoneKey
  name: string
  principals: NetworkUsagePrincipal[]
}

const ZERO: NetworkUsageTotals = { numbers: 0, consumedMessages: 0, sentMessages: 0, campaignMessages: 0 }

function addTotals(a: NetworkUsageTotals, b: NetworkUsageTotals): NetworkUsageTotals {
  return {
    numbers: a.numbers + b.numbers,
    consumedMessages: a.consumedMessages + b.consumedMessages,
    sentMessages: a.sentMessages + b.sentMessages,
    campaignMessages: a.campaignMessages + b.campaignMessages,
  }
}

function groupsOf(usage: NetworkUsage, isDeveloper: boolean): UsageGroup[] {
  const groups: UsageGroup[] = usage.zones.map(zone => ({ key: zone.id, name: zone.name, principals: zone.principals }))
  const outside = [...(usage.home ? [usage.home] : []), ...usage.unzoned]
  if (outside.length) groups.push({ key: NO_ZONE, name: noZoneLabel(isDeveloper), principals: outside })
  return groups
}

/** A principal's numbers billed to one productor (its responsible code), with their totals. */
function onlyCode(principal: NetworkUsagePrincipal, code: string): NetworkUsagePrincipal {
  const numbers = principal.numbers.filter(row => row.responsibleCode?.code === code)
  const totals = numbers.reduce(
    (sum, row) =>
      addTotals(sum, {
        numbers: 1,
        consumedMessages: row.consumedMessages,
        sentMessages: row.sentMessages,
        campaignMessages: row.campaignMessages,
      }),
    ZERO,
  )
  return { ...principal, numbers, totals }
}

/** What a number is doing this month, to narrow a network of many numbers. */
type UsageState = 'todos' | 'con-consumo' | 'cerca' | 'limite' | 'pausado' | 'sin-consumo'

const STATE_OPTIONS: Array<{ value: UsageState; label: string }> = [
  { value: 'todos', label: 'Todos los números' },
  { value: 'con-consumo', label: 'Con consumo' },
  { value: 'cerca', label: 'Cerca del límite (80% o más)' },
  { value: 'limite', label: 'Llegaron al límite' },
  { value: 'pausado', label: 'Asistente pausado' },
  { value: 'sin-consumo', label: 'Sin consumo' },
]

const ADDRESS_FILTERS = {
  state: choice(
    'estado',
    STATE_OPTIONS.map(option => option.value),
    'todos',
  ),
  // The principals without a number (a zone's productores, offices without a line yet) only on request.
  showEmpty: flag('sin-numeros'),
}

function matchesState(row: NetworkUsageNumber, state: UsageState): boolean {
  if (state === 'con-consumo') return row.consumedMessages > 0
  if (state === 'cerca') return row.percentUsed >= 80 && !row.limitReached
  if (state === 'limite') return row.limitReached
  if (state === 'pausado') return row.paused
  if (state === 'sin-consumo') return row.consumedMessages === 0
  return true
}

/** Lower case without accents, to search names as people type them. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/**
 * The numbers that match the search (number, branch, principal or productor) and the state, with their principal's
 * totals recounted; a principal with none of them goes, and so does one without numbers unless `showEmpty`.
 */
function narrowNumbers(groups: UsageGroup[], search: string, state: UsageState, showEmpty: boolean): UsageGroup[] {
  const term = plain(search.trim())
  const narrowing = term !== '' || state !== 'todos'
  return groups
    .map(group => ({
      ...group,
      principals: group.principals.flatMap(principal => {
        if (!narrowing) return principal.numbers.length > 0 || showEmpty ? [principal] : []
        const principalMatches = term !== '' && plain(principal.name).includes(term)
        const numbers = principal.numbers.filter(
          row =>
            matchesState(row, state) &&
            (term === '' ||
              principalMatches ||
              plain(
                [
                  numberLabel(row),
                  row.branchName ?? '',
                  row.responsibleCode?.code ?? '',
                  row.responsibleCode?.holderName ?? '',
                ].join(' '),
              ).includes(term)),
        )
        if (numbers.length === 0) return []
        const totals = numbers.reduce(
          (sum, row) =>
            addTotals(sum, {
              numbers: 1,
              consumedMessages: row.consumedMessages,
              sentMessages: row.sentMessages,
              campaignMessages: row.campaignMessages,
            }),
          ZERO,
        )
        return [{ ...principal, numbers, totals }]
      }),
    }))
    .filter(group => group.principals.length > 0)
}

/** `code`: the chosen productor's code (only with a principal chosen), or null for every one. */
function filterGroups(groups: UsageGroup[], filter: NetworkListFilterValue, code: string | null): UsageGroup[] {
  return groups
    .filter(group => filter.zoneKey === null || group.key === filter.zoneKey)
    .map(group =>
      filter.principalId === null
        ? group
        : {
            ...group,
            principals: group.principals
              .filter(p => p.id === filter.principalId)
              .map(p => (code === null ? p : onlyCode(p, code))),
          },
    )
    .filter(group => group.principals.length > 0)
}

function PlanBar({ row }: { row: NetworkUsageNumber }) {
  const percent = Math.min(100, Math.max(0, row.percentUsed))
  const color = row.limitReached ? 'red' : row.percentUsed >= 80 ? 'yellow' : 'violet'
  return (
    <div className="min-w-[160px]">
      <Progress value={percent} color={color} size="sm" radius="xl" />
      <Text size="xs" c="dimmed" mt={4}>
        <Text span inherit fw={600} c="var(--mantine-color-text)" className="font-mono tabular-nums">
          {int(row.consumedMessages)}
        </Text>{' '}
        de <span className="font-mono tabular-nums">{tokens(row.planMessages)}</span> ·{' '}
        <span className="font-mono tabular-nums">{int(Math.round(row.percentUsed))}%</span>
      </Text>
    </div>
  )
}

/**
 * The plan of one number of the network for the running month. It reads and changes it on the number's own principal
 * (`/admin/billing` with that principal in X-Acting-Principal for these requests only): the panel stays where it is.
 * `/admin/billing` answers the API's running month: if it is no longer the month on screen, nothing is offered.
 */
function NumberPlanForm({ principalId, numberId, period }: { principalId: number; numberId: number; period: string }) {
  const { data, isLoading, isError } = usePrincipalBillingOverview(principalId)
  const row = data?.numbers.find(n => n.id === numberId)
  if (isLoading) return <Loader size="xs" m={8} />
  if (isError || !data)
    return (
      <Text size="xs" c="red">
        No se pudo cargar el plan del número.
      </Text>
    )
  if (data.period !== period) {
    return (
      <Text size="xs" c="dimmed">
        Este mes ya terminó y su plan no cambia más. Elegí el mes en curso para cambiarle el plan.
      </Text>
    )
  }
  if (!row)
    return (
      <Text size="xs" c="dimmed">
        Este número no tiene un plan para elegir.
      </Text>
    )
  return (
    <div className="flex flex-col gap-2.5">
      <Text size="xs" c="dimmed" lh={1.6}>
        El plan de este mes. Al llegar a sus tokens, el bot y el asistente se pausan y el principal elige si pasa al
        siguiente.
      </Text>
      <PlanSelect row={row} plans={data.plans} principalId={principalId} showLabel={false} withinPortal={false} />
    </div>
  )
}

function NumberPlanPopover({
  principalId,
  row,
  period,
}: {
  principalId: number
  row: NetworkUsageNumber
  period: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover opened={open} onChange={setOpen} position="bottom-start" width={320} shadow="md" withinPortal>
      <Popover.Target>
        <Button
          variant="subtle"
          size="compact-xs"
          onClick={() => setOpen(current => !current)}
          aria-label={`Cambiar el plan de ${numberLabel(row)}`}
          leftSection={<Pencil className="size-3.5" />}
        >
          Cambiar
        </Button>
      </Popover.Target>
      <Popover.Dropdown p="sm">
        <Text size="sm" fw={500} mb="xs" className="font-mono tabular-nums">
          {numberLabel(row)}
        </Text>
        {open && <NumberPlanForm principalId={principalId} numberId={row.id} period={period} />}
      </Popover.Dropdown>
    </Popover>
  )
}

function NumberRow({
  row,
  principalId,
  runningPeriod,
}: {
  row: NetworkUsageNumber
  principalId: number
  /** The month on screen when it is the running one (the plan can still change), else null. */
  runningPeriod: string | null
}) {
  return (
    <Table.Tr className="align-top">
      <Table.Td className="pl-10">
        <Group gap={6}>
          <Text size="sm" className="font-mono tabular-nums">
            {numberLabel(row)}
          </Text>
          {!row.isActive && (
            <Badge variant="light" color="gray" size="sm" radius="sm">
              inactivo
            </Badge>
          )}
          {row.paused ? (
            <Badge variant="light" color="red" size="sm" radius="sm">
              asistente en pausa
            </Badge>
          ) : (
            row.limitReached && (
              <Badge variant="light" color="yellow" size="sm" radius="sm">
                llegó al límite
              </Badge>
            )
          )}
        </Group>
        {row.responsibleCode && (
          <Text size="xs" c="dimmed">
            <span className="font-mono tabular-nums">{row.responsibleCode.code}</span>
            {row.responsibleCode.holderName ? ` · ${row.responsibleCode.holderName}` : ''}
          </Text>
        )}
      </Table.Td>
      <Table.Td c="dimmed">
        <Group gap={4}>
          {row.plan ?? '—'}
          {runningPeriod !== null && <NumberPlanPopover principalId={principalId} row={row} period={runningPeriod} />}
        </Group>
      </Table.Td>
      <Table.Td>
        <PlanBar row={row} />
      </Table.Td>
      <Table.Td ta="right" c="dimmed" className={NUM}>
        {int(row.sentMessages)}
      </Table.Td>
      <Table.Td ta="right" pr="md" c="dimmed" className={NUM}>
        {int(row.campaignMessages)}
      </Table.Td>
    </Table.Tr>
  )
}

function PrincipalRows({
  principal,
  runningPeriod,
}: {
  principal: NetworkUsagePrincipal
  runningPeriod: string | null
}) {
  return (
    <>
      <Table.Tr className="bg-secondary/40 hover:bg-secondary/40">
        <Table.Td className="pl-6" fw={500}>
          <Group gap={6}>
            {principal.name}
            {principal.isHome && (
              <Badge variant="light" color="violet" size="sm" radius="sm">
                Tu principal
              </Badge>
            )}
            {!principal.isActive && (
              <Badge variant="light" color="gray" size="sm" radius="sm">
                Inactivo
              </Badge>
            )}
          </Group>
        </Table.Td>
        <Table.Td fz={12} c="dimmed" className="font-mono tabular-nums">
          {principal.totals.numbers === 1 ? '1 número' : `${int(principal.totals.numbers)} números`}
        </Table.Td>
        <Table.Td fz={12} c="dimmed" className="font-mono tabular-nums">
          {tokens(principal.totals.consumedMessages)}
        </Table.Td>
        <Table.Td ta="right" fw={500} className={NUM}>
          {int(principal.totals.sentMessages)}
        </Table.Td>
        <Table.Td ta="right" pr="md" fw={500} className={NUM}>
          {int(principal.totals.campaignMessages)}
        </Table.Td>
      </Table.Tr>
      {principal.numbers.length === 0 ? (
        <Table.Tr>
          <Table.Td colSpan={5} fz={12.5} c="dimmed" className="pl-10">
            Sin números este mes.
          </Table.Td>
        </Table.Tr>
      ) : (
        principal.numbers.map(row => (
          <NumberRow key={row.id} row={row} principalId={principal.id} runningPeriod={runningPeriod} />
        ))
      )}
    </>
  )
}

/**
 * "Consumo de la red" (plan §6.2): every number of the Owner's network by Zona → Principal → Número for a month, in
 * tokens and message counts only (plan by name, the plan's tokens with its bar, sent and campaign messages). No amount
 * at all: `GET /hierarchy/usage` has no field for one. In the running month the Owner changes a number's plan here,
 * on the number's own principal.
 */
/** `billing`: the Owner's Administración › Facturación, the same tokens under its own title. */
export function NetworkUsageView({ variant = 'usage' }: { variant?: 'usage' | 'billing' }) {
  const { isOwner, isDeveloper, isLoading: roleLoading } = useRole()
  const [period, setPeriod] = useMonthFilter()
  const [filter, setFilter] = useNetworkListFilter()
  const [search, setSearch] = useState('')
  const [{ state, showEmpty }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const { data, isLoading, isError } = useNetworkUsage(period, isOwner)
  // The Productor level: a number belongs to the productor it is billed to (its responsible code).
  const { data: principals = [] } = useHierarchyPrincipals(isOwner)
  const code =
    principals.find(p => p.id === filter.principalId)?.codes.find(c => c.id === filter.producerCodeId)?.code ?? null

  if (!roleLoading && !isOwner) {
    return (
      <PageContainer>
        <PanelState kind="empty" icon={Lock} title="«Consumo de la red» es la pantalla de los Owners." />
      </PageContainer>
    )
  }

  const groups = data
    ? narrowNumbers(filterGroups(groupsOf(data, isDeveloper), filter, code), search, state, showEmpty)
    : []
  // A closed month keeps the plans it had; only the running month's can change (on the API too). The month is the
  // API's: the answer on screen is for the chosen month (not the previous one kept while loading), the API has not
  // closed it, and it is Argentina's running month (`thisMonth`, the API's `currentPeriod`), never the browser's
  // local one. The popover checks it again against `/admin/billing`, which answers the API's running month.
  const runningPeriod =
    data && data.period === period && !data.closed && data.period === thisMonth() ? data.period : null
  const filtered = filter.zoneKey !== null || filter.principalId !== null || search.trim() !== '' || state !== 'todos'
  const totals = !data
    ? null
    : filtered
      ? groups.flatMap(group => group.principals).reduce((sum, p) => addTotals(sum, p.totals), ZERO)
      : data.totals

  return (
    <PageContainer>
      <PageHeader
        title={variant === 'billing' ? 'Facturación' : 'Consumo de la red'}
        icon={variant === 'billing' ? Receipt : Network}
        description="Los tokens de cada número de tu red, por zona y principal. Cada número tiene un plan de tokens por mes: la barra muestra cuánto usó de su plan, y en el mes en curso podés cambiarle el plan. Elegido un productor, se ven los números que se le facturan."
      />

      <Group align="flex-end" gap="md" mb="sm">
        <MonthPicker value={period} onChange={setPeriod} id="network-usage-period" />
        <NetworkFilter mode="network" value={filter} onChange={setFilter} />
      </Group>
      <Group gap="sm" mb="md">
        <TextInput
          aria-label="Buscar número, principal o productor"
          placeholder="Buscar número, sucursal, principal o productor…"
          value={search}
          onChange={event => setSearch(event.currentTarget.value)}
          leftSection={<Search className="size-4" />}
          size="sm"
          className="min-w-56 flex-1"
        />
        <Select
          aria-label="Estado"
          placeholder="Todos los números"
          value={state}
          data={STATE_OPTIONS}
          onChange={raw => raw && setFilters({ state: raw as UsageState })}
          allowDeselect={false}
          size="sm"
          w={256}
        />
        <Checkbox
          size="xs"
          checked={showEmpty}
          onChange={event => setFilters({ showEmpty: event.currentTarget.checked })}
          label="Mostrar principales sin números"
        />
      </Group>
      <TokensHint className="mb-5" />

      {data?.closed && (
        <Text size="xs" c="dimmed" mb="md" className="flex items-center gap-1.5">
          <Lock className="size-3.5 shrink-0" />
          Mes cerrado: se muestra como quedó el 1 del mes siguiente.
        </Text>
      )}
      <Crossfade swapKey={listState({ isLoading, isError })}>
        {isError && <PanelState kind="error" title="No se pudo cargar el consumo de la red." className="mb-4" />}

        {isLoading || !totals ? (
          <Skeleton h={104} radius="md" mb="lg" />
        ) : (
          <StatStrip
            className="mb-5"
            stats={[
              {
                key: 'numbers',
                label: 'Números',
                value: int(totals.numbers),
                hint: 'Los números de la red en el mes',
                icon: Phone,
              },
              {
                key: 'sent',
                label: 'Mensajes enviados',
                value: int(totals.sentMessages),
                hint: 'Cada uno cuenta 1 token',
                icon: MessageSquare,
                color: 'blue',
              },
              {
                key: 'campaign',
                label: 'De campaña',
                value: int(totals.campaignMessages),
                hint: 'Incluidos en los enviados · 2 tokens cada uno',
                icon: Megaphone,
                color: 'orange',
              },
              {
                key: 'consumed',
                label: 'Tokens usados',
                value: int(totals.consumedMessages),
                hint: 'Lo que cuentan los planes de los números',
                icon: Coins,
                color: 'green',
              },
            ]}
          />
        )}

        <Paper withBorder radius="md" className="overflow-hidden">
          <Table.ScrollContainer minWidth={760}>
            <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
              <Table.Thead className="bg-secondary/40">
                <Table.Tr className={HEAD_ROW}>
                  <Table.Th pl="md">Zona · Principal · Número</Table.Th>
                  <Table.Th>Plan</Table.Th>
                  <Table.Th>Tokens del plan</Table.Th>
                  <Table.Th ta="right">Enviados</Table.Th>
                  <Table.Th ta="right" pr="md">
                    De campaña
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {isLoading && (
                  <Table.Tr>
                    <Table.Td colSpan={5} pl="md">
                      <Skeleton h={16} />
                    </Table.Td>
                  </Table.Tr>
                )}
                {data && groups.length === 0 && (
                  <Table.Tr>
                    <Table.Td colSpan={5} ta="center" py="xl" c="dimmed">
                      {filtered
                        ? 'Nada coincide con el filtro.'
                        : !showEmpty && data.zones.some(zone => zone.principals.length > 0)
                          ? 'Ningún principal tiene números en este mes. Marcá «Mostrar principales sin números» para verlos.'
                          : 'Tu red todavía no tiene principales.'}
                    </Table.Td>
                  </Table.Tr>
                )}
                {groups.map(group => {
                  const sum = group.principals.reduce((acc, p) => addTotals(acc, p.totals), ZERO)
                  return (
                    <Fragment key={String(group.key)}>
                      <Table.Tr className="hover:bg-transparent">
                        <Table.Td pl="md" pt="md" fz={14} fw={600}>
                          {group.name}
                        </Table.Td>
                        <Table.Td pt="md" fz={12} c="dimmed" className="font-mono tabular-nums">
                          {sum.numbers === 1 ? '1 número' : `${int(sum.numbers)} números`}
                        </Table.Td>
                        <Table.Td pt="md" fz={12} c="dimmed" className="font-mono tabular-nums">
                          {tokens(sum.consumedMessages)}
                        </Table.Td>
                        <Table.Td pt="md" ta="right" fw={600} className={NUM}>
                          {int(sum.sentMessages)}
                        </Table.Td>
                        <Table.Td pt="md" ta="right" pr="md" fw={600} className={NUM}>
                          {int(sum.campaignMessages)}
                        </Table.Td>
                      </Table.Tr>
                      {group.principals.map(principal => (
                        <PrincipalRows key={principal.id} principal={principal} runningPeriod={runningPeriod} />
                      ))}
                    </Fragment>
                  )
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      </Crossfade>
    </PageContainer>
  )
}
