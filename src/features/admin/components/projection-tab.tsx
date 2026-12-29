'use client'

import { useState, type ReactNode } from 'react'
import { Coins, PiggyBank, Receipt, RotateCcw, TrendingUp, Wallet } from 'lucide-react'
import { Badge, Button, Group, NumberInput, Paper, SimpleGrid, Skeleton, Table, Text } from '@mantine/core'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { Projection, ProjectionInputs, ProjectionLine } from '@/types/api/billing'
import { useProjection } from '../hooks/use-billing'
import { useAddressFilters } from '../hooks/use-address'
import { monthParam } from '../lib/address-params'
import { monthLabel } from '../lib/settlement-format'
import { HEAD_ROW, int, MonthPicker, NUM, Section, usd } from './billing-ui'
import { Crossfade, listState } from './crossfade'
import { PanelState, StatStrip, type Stat } from './panel-ui'

const FILTERS = { month: monthParam('mes') }

type FieldKey = keyof ProjectionInputs

interface Field {
  key: FieldKey
  label: string
  description: string
  min: number
  max: number
  step: number
  decimals: number
  prefix?: string
}

/** The limits are the API's (ProjectionQueryDto). */
const FIELDS: Field[] = [
  {
    key: 'clients',
    label: 'Clientes',
    description: 'Organizaciones que pagan',
    min: 1,
    max: 10_000,
    step: 1,
    decimals: 0,
  },
  {
    key: 'numbersPerClient',
    label: 'Números por cliente',
    description: 'En promedio',
    min: 0.1,
    max: 100,
    step: 1,
    decimals: 2,
  },
  {
    key: 'tokensPerNumber',
    label: 'Tokens por número',
    description: 'Por mes, en promedio',
    min: 0,
    max: 100_000,
    step: 100,
    decimals: 0,
  },
  {
    key: 'billedPerNumberUsd',
    label: 'Facturado por número',
    description: 'Por mes, en promedio',
    min: 0,
    max: 10_000,
    step: 5,
    decimals: 2,
    prefix: 'USD ',
  },
]

/** What was typed in each field, as the input gives it ('' while it is empty). Without it, the average. */
type Typed = Partial<Record<FieldKey, number | string>>

/** The typed values the API takes: a field left empty, or half written, still counts as its average. */
function askedFor(typed: Typed): Partial<ProjectionInputs> {
  const asked: Partial<ProjectionInputs> = {}
  for (const { key, min, max } of FIELDS) {
    const raw = typed[key]
    const value = raw === undefined || raw === '' ? NaN : Number(raw)
    if (value >= min && value <= max) asked[key] = value
  }
  return asked
}

/** A cost takes away: −12. Never "-0". */
const signed = ({ kind }: ProjectionLine, amount: number) =>
  usd((Math.round(amount * 100) / 100) * (kind === 'cost' ? -1 : 1) + 0)

/** An estimate reads better without cents. */
const rounded = (amount: number) => usd(Math.round(amount) + 0)

function Profit({ value, format = rounded }: { value: number; format?: (amount: number) => string }) {
  return (
    <Text span inherit c={value < 0 ? 'red' : 'green'}>
      {format(value)}
    </Text>
  )
}

function statsOf({ month, inputs }: Projection): Stat[] {
  return [
    {
      key: 'billed',
      label: 'Facturado',
      value: rounded(month.billedUsd),
      hint: `${int(month.numbers)} ${month.numbers === 1 ? 'número' : 'números'} a ${usd(inputs.billedPerNumberUsd)}, por mes`,
      icon: Receipt,
    },
    {
      key: 'real',
      label: 'Costo real',
      value: rounded(month.realCostUsd),
      hint: 'Mensajes e IA, por mes',
      icon: Wallet,
      color: 'gray',
    },
    {
      key: 'partner',
      label: 'Parte de Nico',
      value: rounded(month.partnerUsd),
      hint: 'Por mes',
      icon: Coins,
      color: 'gray',
    },
    {
      key: 'profit',
      label: 'Ganancia por mes',
      value: <Profit value={month.profitUsd} />,
      hint: 'Lo que queda para Lumarsoft',
      icon: TrendingUp,
      color: 'green',
    },
    {
      key: 'year',
      label: 'Ganancia primer año',
      value: <Profit value={month.yearProfitUsd} />,
      hint: 'Doce meses con esos clientes',
      icon: PiggyBank,
      color: 'green',
    },
  ]
}

function LinesTable({ lines }: { lines: ProjectionLine[] }) {
  return (
    <Paper withBorder radius="md" className="overflow-hidden" data-help="proyeccion-cuenta">
      <Table.ScrollContainer minWidth={520}>
        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs">
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Concepto</Table.Th>
              <Table.Th ta="right">Por número</Table.Th>
              <Table.Th ta="right" pr="md">
                Total por mes
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {lines.map(line => {
              const result = line.kind === 'result'
              const amount = (value: number): ReactNode =>
                result ? <Profit value={value} format={usd} /> : signed(line, value)
              return (
                <Table.Tr key={line.key} className={result ? 'bg-secondary/40' : undefined}>
                  <Table.Td pl="md">
                    <Text fz={13.5} fw={result ? 600 : 500}>
                      {line.label}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {line.hint}
                    </Text>
                  </Table.Td>
                  <Table.Td ta="right" c="dimmed" className={NUM}>
                    {amount(line.perNumberUsd)}
                  </Table.Td>
                  <Table.Td ta="right" pr="md" fw={600} className={NUM}>
                    {amount(line.totalUsd)}
                  </Table.Td>
                </Table.Tr>
              )
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}

function ScaleTable({ projection }: { projection: Projection }) {
  return (
    <Paper withBorder radius="md" className="overflow-hidden" data-help="proyeccion-escala">
      <Table.ScrollContainer minWidth={760}>
        <Table fz={13} verticalSpacing={8} horizontalSpacing="xs">
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className={HEAD_ROW}>
              <Table.Th pl="md">Clientes</Table.Th>
              <Table.Th ta="right">Números</Table.Th>
              <Table.Th ta="right">Facturado</Table.Th>
              <Table.Th ta="right">Costo real</Table.Th>
              <Table.Th ta="right">Parte de Nico</Table.Th>
              <Table.Th ta="right">Ganancia por mes</Table.Th>
              <Table.Th ta="right" pr="md">
                Primer año
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {projection.scale.map(row => {
              const chosen = row.clients === projection.inputs.clients
              return (
                <Table.Tr key={row.clients} bg={chosen ? 'var(--mantine-primary-color-light)' : undefined}>
                  <Table.Td pl="md" fw={600} className={NUM}>
                    <Group gap={8} wrap="nowrap">
                      {int(row.clients)}
                      {chosen && (
                        <Badge variant="light" size="xs" radius="sm" tt="none">
                          Elegido
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                  {[int(row.numbers), rounded(row.billedUsd), rounded(row.realCostUsd), rounded(row.partnerUsd)].map(
                    (value, i) => (
                      <Table.Td key={i} ta="right" c="dimmed" className={NUM}>
                        {value}
                      </Table.Td>
                    ),
                  )}
                  <Table.Td ta="right" fw={600} className={NUM}>
                    <Profit value={row.profitUsd} />
                  </Table.Td>
                  <Table.Td ta="right" pr="md" fw={600} className={NUM}>
                    <Profit value={row.yearProfitUsd} />
                  </Table.Td>
                </Table.Tr>
              )
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}

/**
 * "Proyección" (Developer only): what a month, and the first year, would leave Lumarsoft with other clients, numbers,
 * use or price. Every field starts on the average of a real month and goes back to it when emptied. The API does the
 * sums and refuses them to anyone else. What is typed stays out of the address (docs/panel/navigation.md).
 */
export function ProjectionTab() {
  const [{ month }, setFilters] = useAddressFilters(FILTERS)
  const [typed, setTyped] = useState<Typed>({})
  const asked = askedFor(useDebouncedValue(typed, 350))
  const { data, isLoading, isError, isPlaceholderData, refetch } = useProjection({
    period: month ?? undefined,
    ...asked,
  })
  const empty = data?.reference.numbers === 0

  return (
    <>
      <Group justify="space-between" align="flex-end" gap="md" mb="md">
        <MonthPicker
          id="projection-period"
          value={month ?? data?.reference.period ?? ''}
          onChange={next => setFilters({ month: next })}
        />
        <Text size="xs" c="dimmed" maw={448}>
          {data &&
            !empty &&
            `Los promedios salen de ${monthLabel(data.reference.period)}: ${int(data.reference.clients)} ${data.reference.clients === 1 ? 'cliente' : 'clientes'} y ${int(data.reference.numbers)} ${data.reference.numbers === 1 ? 'número' : 'números'}.${data.reference.live ? ' El mes sigue abierto: todavía pueden cambiar.' : ''}`}
        </Text>
      </Group>

      <Crossfade swapKey={listState({ isLoading, isError })}>
        {isError && (
          <PanelState
            kind="error"
            title="No se pudo calcular la proyección."
            onRetry={() => void refetch()}
            className="mb-4"
          />
        )}
        {isLoading && (
          <>
            <Skeleton h={104} radius="md" mb="md" />
            <PanelState kind="loading" skeleton="rows" />
          </>
        )}
        {data && !isError && empty && (
          <PanelState
            kind="empty"
            title={`Ningún número trabajó en ${monthLabel(data.reference.period)}.`}
            hint="Elegí otro mes para tomar los promedios."
          />
        )}
        {data && !isError && !empty && (
          <>
            <Paper withBorder radius="md" p="md" mb="md" data-help="proyeccion-datos">
              <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="md">
                {FIELDS.map(({ key, label, description, min, max, step, decimals, prefix }) => (
                  <NumberInput
                    key={key}
                    id={`projection-${key}`}
                    label={label}
                    description={description}
                    size="sm"
                    min={min}
                    max={max}
                    step={step}
                    decimalScale={decimals}
                    allowNegative={false}
                    decimalSeparator=","
                    thousandSeparator="."
                    prefix={prefix}
                    classNames={{ input: 'font-mono tabular-nums' }}
                    value={typed[key] ?? data.defaults[key]}
                    onChange={value => setTyped(current => ({ ...current, [key]: value }))}
                    onBlur={() => {
                      if (typed[key] === '') setTyped(current => ({ ...current, [key]: undefined }))
                    }}
                  />
                ))}
              </SimpleGrid>
              <Group justify="space-between" gap="sm" mt="sm">
                <Text size="xs" c="dimmed">
                  Cambiá lo que quieras probar. Un campo vacío vuelve a su promedio.
                </Text>
                <Button
                  variant="subtle"
                  size="compact-sm"
                  leftSection={<RotateCcw className="size-3.5" />}
                  disabled={Object.keys(asked).length === 0}
                  onClick={() => setTyped({})}
                >
                  Volver a los promedios
                </Button>
              </Group>
            </Paper>

            <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <div data-help="proyeccion-resultado">
                <StatStrip stats={statsOf(data)} className="mb-3" />
              </div>
              {data.note && (
                <Text size="xs" c="dimmed" mb="lg">
                  {data.note}
                </Text>
              )}

              <Section title="Cómo se llega a esa ganancia">
                <LinesTable lines={data.lines} />
              </Section>

              <Section title="Según cuántos clientes">
                <ScaleTable projection={data} />
              </Section>

              <Text size="xs" c="dimmed" maw={768}>
                Esta pestaña la ve solo Lumarsoft. Supone clientes que usan Polisend como los de ese mes y que todos
                pagan su plan, sin meses de prueba. No incluye servidores, sueldos ni impuestos.
              </Text>
            </div>
          </>
        )}
      </Crossfade>
    </>
  )
}
