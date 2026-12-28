'use client'

import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Coins, Landmark, Receipt, Scale, TrendingUp, Wallet } from 'lucide-react'
import { Alert, Badge, Group, Paper, Skeleton, Table, Text } from '@mantine/core'
import type {
  MetaCostSource,
  RealCostsMonth,
  RealCostsNumber,
  RealCostsOrganization,
  RealFigures,
} from '@/types/api/billing'
import { useRealCosts } from '../hooks/use-billing'
import { useMonthFilter } from '../hooks/use-month-filter'
import { numberLabel } from '../lib/number-label'
import { HEAD_ROW, int, MonthPicker, NUM, thisMonth, usd } from './billing-ui'
import { Crossfade, listState } from './crossfade'
import { PanelState, StatStrip, type Stat } from './panel-ui'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <Text component="h2" fz={14} fw={600} mb="xs">
        {title}
      </Text>
      {children}
    </section>
  )
}

/** An amount the API could not compute (no settlement terms) shows as "—". */
const money = (n: number | null) => (n === null ? '—' : usd(n))

/** What is left for Lumarsoft: green, red when it loses money, grey when unknown. */
const resultColor = (n: number | null) => (n === null ? 'dimmed' : n < 0 ? 'red' : 'green')

const SOURCE: Record<MetaCostSource, { label: string; color: string; title: string }> = {
  charged: { label: 'Meta', color: 'green', title: 'Lo que Meta informa que cobró, en dólares.' },
  list: {
    label: 'Lista',
    color: 'blue',
    title: 'Los mensajes que contó Meta, a su precio de lista: no informó el costo en dólares.',
  },
  recorded: {
    label: 'Polisend',
    color: 'yellow',
    title: 'Los mensajes que registró Polisend, al precio de lista de Meta: Meta no se pudo leer para este número.',
  },
}

function Result({ value }: { value: number | null }) {
  return (
    <Text span inherit c={resultColor(value)}>
      {money(value)}
    </Text>
  )
}

/** The columns every row shares: an organization, a number and the month. */
function FigureCells({ figures }: { figures: RealFigures }) {
  const cell = (value: ReactNode, props: { c?: string; fw?: number; pr?: string } = {}) => (
    <Table.Td ta="right" c="dimmed" className={NUM} {...props}>
      {value}
    </Table.Td>
  )
  return (
    <>
      {cell(
        <>
          {int(figures.metaMessages)}
          <Text size="xs" c="dimmed" className="whitespace-nowrap">
            {figures.messagesNote}
          </Text>
        </>,
      )}
      {cell(int(figures.campaigns.messages))}
      {cell(int(figures.assistant.answers))}
      {cell(usd(figures.metaCostUsd))}
      {cell(usd(figures.botAi.costUsd))}
      {cell(usd(figures.assistant.costUsd))}
      {cell(usd(figures.realCostUsd), { c: undefined, fw: 600 })}
      {cell(money(figures.informedCostUsd), { c: undefined })}
      {cell(money(figures.differenceUsd), { c: resultColor(figures.differenceUsd), fw: 600, pr: 'md' })}
    </>
  )
}

const COLUMNS = 10

function NumberRow({ row }: { row: RealCostsNumber }) {
  const source = SOURCE[row.metaSource]
  const gap = row.metaMessages - row.recordedMessages
  return (
    <Table.Tr className="bg-secondary/30">
      <Table.Td className="pl-10">
        <Group gap={6} wrap="nowrap">
          <span className="font-mono whitespace-nowrap tabular-nums">{numberLabel(row)}</span>
          <Badge variant="light" color={source.color} size="xs" radius="sm" title={source.title} className="shrink-0">
            {source.label}
          </Badge>
        </Group>
        <Text size="xs" c="dimmed">
          {row.usageNote}
        </Text>
        <Text size="xs" c="dimmed">
          {row.metaSource === 'recorded'
            ? 'Sin datos de Meta este mes'
            : gap === 0
              ? 'Meta y Polisend cuentan lo mismo'
              : `Polisend contó ${int(row.recordedMessages)} (${gap > 0 ? `faltan ${int(gap)}` : `${int(-gap)} de más`})`}
          {row.metaCharged &&
            row.metaCharged.currency !== 'USD' &&
            ` · Meta cobró ${row.metaCharged.currency} ${row.metaCharged.amount.toLocaleString('es-AR')}`}
        </Text>
      </Table.Td>
      <FigureCells figures={row} />
    </Table.Tr>
  )
}

function OrganizationRows({ org }: { org: RealCostsOrganization }) {
  const [open, setOpen] = useState(false)
  const Chevron = open ? ChevronDown : ChevronRight
  return (
    <>
      <Table.Tr className="cursor-pointer" onClick={() => setOpen(!open)}>
        <Table.Td pl="sm">
          <span className="flex items-start gap-1.5">
            <Chevron className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="flex flex-col">
              <Text span fw={500} fz={13.5}>
                {org.name}
              </Text>
              <Text span size="xs" c="dimmed">
                {org.numbers.length === 1 ? '1 número' : `${int(org.numbers.length)} números`}
                {org.unpricedAnswers > 0 &&
                  ` · ${int(org.unpricedAnswers)} respuestas del asistente sin costo registrado`}
              </Text>
            </span>
          </span>
        </Table.Td>
        <FigureCells figures={org.totals} />
      </Table.Tr>
      {open && org.numbers.map(row => <NumberRow key={row.id} row={row} />)}
    </>
  )
}

function ConceptsTable({ month }: { month: RealCostsMonth }) {
  const { totals } = month
  return (
    <Paper withBorder radius="md" className="overflow-hidden" data-help="costos-desglose">
      <Table.ScrollContainer minWidth={640}>
        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs">
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Concepto</Table.Th>
              <Table.Th ta="right">Cantidad</Table.Th>
              <Table.Th ta="right">Costo real</Table.Th>
              <Table.Th ta="right">Costo Lumarsoft informado</Table.Th>
              <Table.Th ta="right" pr="md">
                Diferencia
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {month.concepts.map(concept => {
              const difference = concept.informedUsd === null ? null : concept.informedUsd - concept.realUsd
              return (
                <Table.Tr key={concept.key}>
                  <Table.Td pl="md">
                    <Text fz={13.5} fw={500}>
                      {concept.label}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {concept.hint}
                    </Text>
                  </Table.Td>
                  <Table.Td ta="right" c="dimmed" className={NUM}>
                    {int(concept.count)}
                  </Table.Td>
                  <Table.Td ta="right" fw={600} className={NUM}>
                    {usd(concept.realUsd)}
                  </Table.Td>
                  <Table.Td ta="right" className={NUM}>
                    {money(concept.informedUsd)}
                  </Table.Td>
                  <Table.Td ta="right" pr="md" fw={600} c={resultColor(difference)} className={NUM}>
                    {money(difference)}
                  </Table.Td>
                </Table.Tr>
              )
            })}
          </Table.Tbody>
          <Table.Tfoot className="bg-secondary/40">
            <Table.Tr>
              <Table.Th pl="md">Total</Table.Th>
              <Table.Th />
              <Table.Th ta="right" className={NUM}>
                {usd(totals.realCostUsd)}
              </Table.Th>
              <Table.Th ta="right" className={NUM}>
                {money(totals.informedCostUsd)}
              </Table.Th>
              <Table.Th ta="right" pr="md" className={NUM}>
                <Result value={totals.differenceUsd} />
              </Table.Th>
            </Table.Tr>
          </Table.Tfoot>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}

function statsOf({ totals, informedTokenUsd }: RealCostsMonth): Stat[] {
  return [
    {
      key: 'real',
      label: 'Costo real',
      value: usd(totals.realCostUsd),
      hint: `Meta ${usd(totals.metaCostUsd)} · IA ${usd(totals.botAi.costUsd + totals.assistant.costUsd)}`,
      icon: Wallet,
      color: 'gray',
    },
    {
      key: 'informed',
      label: 'Costo informado',
      value: money(totals.informedCostUsd),
      hint:
        informedTokenUsd === null
          ? 'Sin costo por token configurado'
          : `Costo Lumarsoft: ${int(totals.settledTokens)} tokens a USD ${informedTokenUsd.toLocaleString('es-AR', { maximumFractionDigits: 4 })}`,
      icon: Coins,
      color: 'gray',
    },
    {
      key: 'difference',
      label: 'Diferencia',
      value: <Result value={totals.differenceUsd} />,
      hint: 'Informado menos real: queda para Lumarsoft',
      icon: Scale,
      color: 'green',
    },
    {
      key: 'margin',
      label: 'Margen Lumarsoft',
      value: money(totals.lumarsoftMarginUsd),
      hint: `Su parte del margen · Nico ${money(totals.nicoMarginUsd)}`,
      icon: Landmark,
      color: 'blue',
    },
    {
      key: 'profit',
      label: 'Ganancia real Lumarsoft',
      value: <Result value={totals.lumarsoftProfitUsd} />,
      hint: 'La diferencia más su margen',
      icon: TrendingUp,
      color: 'green',
    },
    {
      key: 'billed',
      label: 'Facturado',
      value: usd(totals.billedUsd),
      hint: 'Los planes del mes',
      icon: Receipt,
    },
  ]
}

const dayBefore = (iso: string) =>
  new Date(new Date(iso).getTime() - 1).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Argentina/Buenos_Aires',
  })

/** The accounts Meta could not be read for: their cost is an estimate until it answers. */
function FailedAccounts({ failed }: { failed: RealCostsMonth['meta']['failed'] }) {
  if (failed.length === 0) return null
  return (
    <Alert variant="light" color="yellow" radius="md" p="sm" mb="md">
      <Text size="xs">
        Meta no respondió por {failed.length === 1 ? 'una cuenta' : `${int(failed.length)} cuentas`} de WhatsApp. Sus
        números se calculan con lo que registró Polisend, al precio de lista de Meta:
      </Text>
      {failed.map(account => (
        <Text key={account.wabaId} size="xs" mt={4}>
          <span className="font-mono">{account.numbers.join(', ')}</span>: {account.error}
        </Text>
      ))}
    </Alert>
  )
}

/**
 * "Costos reales" (Developer only): what each number really used and what Meta and the AI really charge for it, next to
 * the Costo Lumarsoft the partner is informed. The API refuses it to anyone else.
 */
export function RealCostsTab() {
  const [period, setPeriod] = useMonthFilter()
  const { data, isLoading, isError, isPlaceholderData } = useRealCosts(period, period === thisMonth())

  return (
    <>
      <Group justify="space-between" align="flex-end" gap="md" mb="md">
        <MonthPicker id="real-costs-period" value={period} onChange={setPeriod} />
        <Text size="xs" c="dimmed" maw={448}>
          {data?.live
            ? `Meta informa días completos: hasta el ${dayBefore(data.meta.through)} es su propia cuenta, y lo de hoy es lo que registró Polisend.`
            : data
              ? 'Mes terminado: es la cuenta de Meta del mes completo.'
              : null}
        </Text>
      </Group>

      <Crossfade swapKey={listState({ isLoading, isError })}>
        {isError && <PanelState kind="error" title="No se pudieron cargar los costos reales." className="mb-4" />}
        {isLoading && (
          <>
            <Skeleton h={104} radius="md" mb="md" />
            <PanelState kind="loading" skeleton="rows" />
          </>
        )}
        {data && !isError && (
          <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <FailedAccounts failed={data.meta.failed} />
            <div data-help="costos-resumen">
              <StatStrip stats={statsOf(data)} className="mb-6" />
            </div>

            <Section title="De qué está hecho el costo">
              <ConceptsTable month={data} />
            </Section>

            <Section title="Por organización y número">
              <Paper withBorder radius="md" className="overflow-hidden" data-help="costos-por-numero">
                <Table.ScrollContainer minWidth={1000}>
                  <Table fz={13} verticalSpacing={8} horizontalSpacing="xs" highlightOnHover>
                    <Table.Thead className="bg-secondary/40">
                      <Table.Tr className={HEAD_ROW}>
                        <Table.Th pl="md">Organización · Número</Table.Th>
                        <Table.Th ta="right">Mensajes</Table.Th>
                        <Table.Th ta="right">Campañas</Table.Th>
                        <Table.Th ta="right">IA panel</Table.Th>
                        <Table.Th ta="right">Costo Meta</Table.Th>
                        <Table.Th ta="right">Costo IA bot</Table.Th>
                        <Table.Th ta="right">Costo IA panel</Table.Th>
                        <Table.Th ta="right">Costo real</Table.Th>
                        <Table.Th ta="right">Informado</Table.Th>
                        <Table.Th ta="right" pr="md">
                          Diferencia
                        </Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {data.organizations.length === 0 && (
                        <Table.Tr>
                          <Table.Td colSpan={COLUMNS} ta="center" py="xl" c="dimmed">
                            No hay organizaciones.
                          </Table.Td>
                        </Table.Tr>
                      )}
                      {data.organizations.map(org => (
                        <OrganizationRows key={org.id} org={org} />
                      ))}
                      {data.unlistedNumbers.map(row => (
                        <Table.Tr key={`unlisted-${row.id}`}>
                          <Table.Td className="pl-8.5">
                            <span className="font-mono whitespace-nowrap tabular-nums">{row.number}</span>
                            <Text size="xs" c="dimmed">
                              {row.organizationName} · ya no está en el tablero
                            </Text>
                          </Table.Td>
                          <FigureCells figures={row} />
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </Paper>
            </Section>

            <Text size="xs" c="dimmed" maw={768}>
              Esta pestaña la ve solo Lumarsoft. «Mensajes» incluye las campañas. No están incluidos los servidores, los
              impuestos, los trabajos internos de IA de la plataforma ni las respuestas del asistente que usan Lumarsoft
              o un Owner: su costo no se registra por número.
            </Text>
          </div>
        )}
      </Crossfade>
    </>
  )
}
