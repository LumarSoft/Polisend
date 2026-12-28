import { BadgeDollarSign, MessageCircleReply, Send, Trophy, UserCheck, Wallet, XCircle } from 'lucide-react'
import { Group, Paper, Select, Table, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { Campaign, CampaignResultCounts, CampaignResultsResponse } from '@/types/api/campaigns'
import { useCampaignResults } from '../hooks/use-campaigns'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useRole } from '../hooks/use-role'
import { useTaskPeople } from '../hooks/use-tasks'
import { formatPremium, formatRate } from '../lib/campaigns-format'
import { ScopeFilter } from './scope-filter'
import { Crossfade, listState } from './crossfade'
import { useShownView } from '../hooks/use-shown-view'
import { FoldLabel, PanelState, StatStrip, type Stat } from './panel-ui'
import { choice, idParam } from '../lib/address-params'
import { useAddressFilters } from '../hooks/use-address'

/** The Select's value for "Todo el equipo" (the state keeps it as ''). */
const EVERYONE = 'all'

type Period = '30' | '90' | 'month' | 'year' | 'all'

const PERIOD_LABELS: Record<Period, string> = {
  '30': 'Últimos 30 días',
  '90': 'Últimos 90 días',
  month: 'Este mes',
  year: 'Este año',
  all: 'Desde el principio',
}

const ADDRESS_FILTERS = {
  period: choice('periodo', Object.keys(PERIOD_LABELS) as Period[], '90'),
  assignedToId: idParam('asesor'),
}

/** The day, as the API reads it (YYYY-MM-DD, Argentina). */
const day = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })

/** The period's first day; the end is always today. */
function periodFrom(period: Period, now = new Date()): string | undefined {
  switch (period) {
    case '30':
      return day(new Date(now.getTime() - 30 * 86_400_000))
    case '90':
      return day(new Date(now.getTime() - 90 * 86_400_000))
    case 'month':
      return day(now).slice(0, 8) + '01'
    case 'year':
      return day(now).slice(0, 5) + '01-01'
    case 'all':
      return '2026-01-01'
  }
}

/** "12 entregados · 2 no entregados · + 3 contactados por otra vía", with only the parts that apply. */
function sentHint(totals: CampaignResultsResponse['totals']): string {
  const parts: string[] = []
  if (totals.delivered != null && totals.sent) parts.push(`${totals.delivered} entregados`)
  if (totals.undelivered) parts.push(`${totals.undelivered} no entregados`)
  if (totals.marked) parts.push(`+ ${totals.marked} contactados por otra vía`)
  return parts.length ? parts.join(' · ') : 'mensajes de WhatsApp'
}

function buildKpis(totals: CampaignResultsResponse['totals']): Stat[] {
  const contacted = totals.contacted
  return [
    {
      key: 'sent',
      label: 'Enviados',
      value: String(totals.sent),
      hint: sentHint(totals),
      icon: Send,
      color: 'blue',
    },
    {
      key: 'replied',
      label: 'Respondieron',
      value: String(totals.replied),
      hint: `${formatRate(totals.replied, contacted)} de los contactados`,
      icon: MessageCircleReply,
      color: 'yellow',
    },
    {
      key: 'quoted',
      label: 'Cotizaciones',
      value: String(totals.quoted),
      hint: `${formatRate(totals.quoted, contacted)} de los contactados`,
      icon: BadgeDollarSign,
      color: 'violet',
    },
    {
      key: 'won',
      label: 'Ventas',
      value: String(totals.won),
      hint: `${formatRate(totals.won, contacted)} de los contactados`,
      icon: Trophy,
      color: 'green',
    },
    {
      key: 'lost',
      label: 'Perdidas',
      value: String(totals.lost),
      hint: totals.open ? `${totals.open} todavía abiertas` : 'ninguna abierta',
      icon: XCircle,
      color: 'red',
    },
    {
      key: 'premium',
      label: 'Prima generada',
      value: formatPremium(totals.premium),
      hint: 'de las pólizas vendidas',
      icon: Wallet,
      color: 'violet',
    },
  ]
}

const NUM = 'font-mono whitespace-nowrap tabular-nums fold:text-left!'

/** A count with its share of the contacted, dimmed. */
function Rate({ part, whole }: { part: number; whole: number }) {
  return <span className="ml-1 text-[11px] text-muted-foreground">{formatRate(part, whole)}</span>
}

function CountCells({ counts }: { counts: CampaignResultCounts }) {
  return (
    <>
      <Table.Td ta="right" className={NUM}>
        <FoldLabel block>Contactados</FoldLabel>
        {counts.contacted}
      </Table.Td>
      <Table.Td ta="right" className={NUM}>
        <FoldLabel block>Respondieron</FoldLabel>
        {counts.replied}
        <Rate part={counts.replied} whole={counts.contacted} />
      </Table.Td>
      <Table.Td ta="right" className={NUM}>
        <FoldLabel block>Cotizaciones</FoldLabel>
        {counts.quoted}
        <Rate part={counts.quoted} whole={counts.contacted} />
      </Table.Td>
      <Table.Td ta="right" className={NUM}>
        <FoldLabel block>Ventas</FoldLabel>
        <Text component="span" inherit c="green">
          {counts.won}
        </Text>
        <Rate part={counts.won} whole={counts.contacted} />
      </Table.Td>
      <Table.Td ta="right" className={NUM}>
        <FoldLabel block>Perdidas</FoldLabel>
        {counts.lost}
      </Table.Td>
      <Table.Td ta="right" className={NUM}>
        <FoldLabel block>Abiertas</FoldLabel>
        {counts.open}
      </Table.Td>
      {/* Folded, the premium goes under the name. */}
      <Table.Td ta="right" pr="md" className={cn(NUM, 'fold:-order-1 fold:col-span-3')}>
        <FoldLabel>Prima </FoldLabel>
        {formatPremium(counts.premium)}
      </Table.Td>
    </>
  )
}

function CountHeads() {
  return (
    <>
      <Table.Th ta="right">Contactados</Table.Th>
      <Table.Th ta="right">Respondieron</Table.Th>
      <Table.Th ta="right">Cotizaciones</Table.Th>
      <Table.Th ta="right">Ventas</Table.Th>
      <Table.Th ta="right">Perdidas</Table.Th>
      <Table.Th ta="right">Abiertas</Table.Th>
      <Table.Th ta="right" pr="md">
        Prima
      </Table.Th>
    </>
  )
}

/** "Resultados": what the campaign produced in a period, in total and by the person who followed each client. */
export function CampaignResultsTab({ campaign }: { campaign: Campaign }) {
  const [{ period, assignedToId }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const [scope, setScope] = useScopeFilterState()
  // An Owner chooses the productor above the tabs: here only the numbers.
  const { isOwner } = useRole()
  const { data: people = [] } = useTaskPeople()
  const { data, isLoading, isError, isPlaceholderData } = useCampaignResults(
    {
      kind: campaign.kind,
      from: periodFrom(period),
      ...scope,
      assignedToId: assignedToId ?? undefined,
    },
    campaign.plan.included,
  )
  const shown = useShownView({ period, scope, assignedToId }, isPlaceholderData)

  if (!campaign.plan.included) {
    return <PanelState kind="empty" title="Tu plan no incluye esta campaña." />
  }

  const row = data?.campaigns.find(c => c.kind === campaign.kind)
  const totals = data?.totals

  return (
    <>
      <Group gap="xs" align="flex-end" mb="md">
        <Select
          value={period}
          onChange={value => value && setFilters({ period: value as Period })}
          data={(Object.keys(PERIOD_LABELS) as Period[]).map(value => ({ value, label: PERIOD_LABELS[value] }))}
          allowDeselect={false}
          size="sm"
          aria-label="Período"
          className="w-full sm:w-48"
        />
        <ScopeFilter value={scope} onChange={setScope} className="sm:w-64" numbersOnly={isOwner} />
        <Select
          value={assignedToId === null ? EVERYONE : String(assignedToId)}
          onChange={value => setFilters({ assignedToId: !value || value === EVERYONE ? null : Number(value) })}
          data={[
            { value: EVERYONE, label: 'Todo el equipo' },
            ...people.map(person => ({ value: String(person.id), label: person.name ?? person.email })),
          ]}
          allowDeselect={false}
          size="sm"
          aria-label="Asesor"
          className="w-full sm:w-56"
        />
      </Group>

      <Crossfade swapKey={listState({ isLoading, isError })}>
        {isError && <PanelState kind="error" title="No se pudieron cargar los resultados." />}

        {isLoading && <PanelState kind="loading" skeleton="cards" />}

        {totals && (
          <Crossfade swapKey={shown.key}>
            <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <StatStrip stats={buildKpis(totals)} />
              <Text size="xs" c="dimmed" mt="sm">
                Cada oportunidad cuenta en el período en que se contactó al cliente. Las respuestas, cotizaciones y
                ventas las detecta el sistema solo; las perdidas las marca la oficina.
              </Text>

              <Text component="h3" fz={14} fw={600} mt="xl" mb="xs">
                Por asesor
              </Text>
              <Paper withBorder radius="md" className="overflow-hidden">
                <Table.ScrollContainer minWidth={760} className="table-fold [--fold-columns:repeat(3,minmax(0,1fr))]">
                  <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
                    <Table.Thead className="bg-secondary/40">
                      <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
                        <Table.Th pl="md">Asesor</Table.Th>
                        <CountHeads />
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {data.byAssignee.length === 0 && (
                        <Table.Tr>
                          <Table.Td colSpan={8} p={0}>
                            <PanelState kind="empty" bare title="Todavía no hay oportunidades en este período." />
                          </Table.Td>
                        </Table.Tr>
                      )}
                      {data.byAssignee.map(person => (
                        <Table.Tr key={person.user?.id ?? 'none'}>
                          <Table.Td pl="md" className="fold:order-first fold:col-span-3 fold:font-medium">
                            <Group gap={6} wrap="nowrap">
                              <UserCheck className="size-3.5 text-muted-foreground" />
                              {person.user ? (person.user.name ?? 'Sin nombre') : 'Sin asignar'}
                            </Group>
                          </Table.Td>
                          <CountCells counts={person} />
                        </Table.Tr>
                      ))}
                      {row && data.byAssignee.length > 1 && (
                        <Table.Tr className="bg-secondary/40 font-medium">
                          <Table.Td pl="md" className="fold:order-first fold:col-span-3">
                            Total
                          </Table.Td>
                          <CountCells counts={row} />
                        </Table.Tr>
                      )}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </Paper>
            </div>
          </Crossfade>
        )}
      </Crossfade>
    </>
  )
}
