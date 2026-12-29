'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { BarChart3, Download, Table2 } from 'lucide-react'
import { Button, Paper, Skeleton, Table, Text } from '@mantine/core'
import { saveBlob } from '@/lib/download'
import { cn } from '@/lib/utils'
import type { MonthlyPoint } from '@/types/api/dashboard'
import { useAddressFilters } from '../hooks/use-address'
import { useDashboardMonthly } from '../hooks/use-dashboard'
import { choice, flag, monthParam } from '../lib/address-params'
import {
  MONTHLY_KEYS,
  longMonth,
  monthlyChange,
  monthlyCsvBlob,
  monthlyMetricsOf,
  monthlySentence,
  monthlyValue,
  shortMonth,
  type MonthlyMetric,
} from '../lib/monthly-format'
import { AskAssistantButton } from './assistant-launcher'
import { Crossfade } from './crossfade'
import { ChangeChip, EASE, ON_VIEW, Reveal, STILL } from './metric-motion'
import { MetricsSection } from './metrics-section'
import { FoldLabel, PanelState } from './panel-ui'
import type { ScopeFilterValue } from './scope-filter'

const FILTERS = {
  metric: choice('dato', MONTHLY_KEYS, 'newPolicies'),
  month: monthParam('mes'),
  table: flag('tabla'),
}

/** The last whole month: what each number shows until somebody picks another. */
function lastClosed(months: MonthlyPoint[]): number {
  const index = months.findLastIndex(month => !month.running)
  return index === -1 ? months.length - 1 : index
}

function MetricPicker({
  metrics,
  selected,
  onPick,
}: {
  metrics: MonthlyMetric[]
  selected: MonthlyMetric
  onPick: (metric: MonthlyMetric) => void
}) {
  const reduced = useReducedMotion()
  return (
    <div role="group" aria-label="Número a ver mes a mes" className="flex flex-wrap gap-1.5">
      {metrics.map(metric => {
        const active = metric.key === selected.key
        return (
          <button
            key={metric.key}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(metric)}
            className={cn(
              'relative rounded-full border px-3 py-1.5 text-[12.5px] leading-none font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ember touch:py-2.5',
              active
                ? 'border-transparent text-ink'
                : 'border-line-2 text-muted-foreground hover:border-line hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={reduced ? undefined : 'monthly-metric'}
                className="absolute inset-0 rounded-full border border-ember-ring bg-ember-soft"
                transition={{ duration: 0.3, ease: EASE }}
              />
            )}
            <span className="relative">{metric.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function Column({
  metric,
  point,
  share,
  index,
  selected,
  onPick,
}: {
  metric: MonthlyMetric
  point: MonthlyPoint
  share: number
  index: number
  selected: boolean
  onPick: () => void
}) {
  const reduced = useReducedMotion()
  const value = monthlyValue(point, metric.key)
  const label = value == null ? 'sin dato' : metric.format(value)
  // The rest is the room for the number on top.
  const height = `${share * 0.82}%`
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${longMonth(point.month)}${point.running ? ', en curso' : ''}: ${label}`}
      title={`${longMonth(point.month)}: ${label}`}
      onClick={onPick}
      className="group/col flex h-full min-w-0 flex-1 flex-col items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ember"
    >
      <span className="flex w-full flex-1 flex-col items-center justify-end border-b border-line">
        <span
          className={cn(
            'mb-1 text-[11.5px] leading-none whitespace-nowrap tabular-nums',
            selected ? 'font-semibold text-ink' : 'text-muted-foreground max-sm:invisible',
          )}
        >
          {value == null ? <span className="text-[10.5px] max-sm:hidden">sin dato</span> : metric.short(value)}
        </span>
        {value != null && (
          <motion.span
            className={cn(
              'block w-[56%] max-w-12 min-w-2 rounded-t-[4px] transition-[background-color,opacity] duration-200',
              selected ? 'bg-ember' : 'bg-ember opacity-35 group-hover/col:opacity-65',
            )}
            initial={{ height: reduced ? height : 0 }}
            whileInView={{ height }}
            viewport={ON_VIEW}
            transition={reduced ? STILL : { duration: 0.6, ease: EASE, delay: index * 0.03 }}
          />
        )}
      </span>
      <span
        className={cn(
          'mt-1.5 text-[11.5px] leading-tight',
          selected ? 'font-semibold text-ink' : 'text-muted-foreground group-hover/col:text-ink',
        )}
      >
        {shortMonth(point.month)}
        <span className="block h-3.5 text-[10.5px] font-normal whitespace-nowrap text-muted-foreground">
          {point.running ? 'en curso' : index === 0 || point.month.endsWith('-01') ? point.month.slice(0, 4) : ''}
        </span>
      </span>
    </button>
  )
}

function MonthlyChart({
  metric,
  months,
  selected,
  onPick,
}: {
  metric: MonthlyMetric
  months: MonthlyPoint[]
  selected: number
  onPick: (index: number) => void
}) {
  const reduced = useReducedMotion()
  // Every scale starts at zero, so a bar twice as tall is twice as much.
  const max = Math.max(...months.map(month => monthlyValue(month, metric.key) ?? 0), 1)
  const change = monthlyChange(metric, months, selected)
  const sentence = monthlySentence(metric, months, selected)
  return (
    <>
      <div className="flex min-h-[58px] items-start gap-2 sm:min-h-[46px]" aria-live="polite">
        <motion.p
          key={sentence}
          className="text-[15px] leading-snug text-pretty text-ink"
          initial={reduced ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {sentence}{' '}
          {change && (
            <span className="inline-block align-[1px]">
              <ChangeChip change={change} against="contra el mes anterior" />
            </span>
          )}
        </motion.p>
      </div>
      <div className="mt-3 flex h-[220px]">
        {months.map((point, index) => (
          <Column
            key={point.month}
            metric={metric}
            point={point}
            share={((monthlyValue(point, metric.key) ?? 0) / max) * 100}
            index={index}
            selected={index === selected}
            onPick={() => onPick(index)}
          />
        ))}
      </div>
    </>
  )
}

function MonthlyTable({ metrics, months }: { metrics: MonthlyMetric[]; months: MonthlyPoint[] }) {
  const newest = months.map((_, index) => months.length - 1 - index)
  return (
    <Table.ScrollContainer minWidth={760} className="table-fold">
      <Table fz={13} verticalSpacing={9} horizontalSpacing="sm">
        <Table.Thead>
          <Table.Tr className="text-[12px] text-muted-foreground [&>th]:font-medium">
            <Table.Th scope="col">Mes</Table.Th>
            {metrics.map(metric => (
              <Table.Th key={metric.key} scope="col" ta="right">
                {metric.label}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {newest.map(index => {
            const month = months[index]
            return (
              <Table.Tr key={month.month}>
                <Table.Th scope="row" fw={500} className="whitespace-nowrap fold:col-span-2">
                  {shortMonth(month.month)} {month.month.slice(0, 4)}
                  {month.running ? <span className="ml-1.5 font-normal text-muted-foreground">en curso</span> : null}
                </Table.Th>
                {metrics.map(metric => {
                  const value = monthlyValue(month, metric.key)
                  return (
                    <Table.Td key={metric.key} className="text-right tabular-nums fold:text-left">
                      <FoldLabel block>{metric.label}</FoldLabel>
                      {value == null ? (
                        <span className="text-muted-foreground">
                          {metric.close && month.running ? 'al cierre' : 'sin dato'}
                        </span>
                      ) : (
                        metric.format(value)
                      )}
                    </Table.Td>
                  )
                })}
              </Table.Tr>
            )
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  )
}

/** How each month went, one number at a time: pick a number, pick a month and it is said in a sentence. */
export function MetricsMonthly({ scope, enabled }: { scope: ScopeFilterValue; enabled: boolean }) {
  const { data, isLoading, isError, refetch } = useDashboardMonthly(scope, enabled)
  const [{ metric: key, month, table }, setFilters] = useAddressFilters(FILTERS)
  const months = data?.months ?? []
  const metrics = monthlyMetricsOf(months)
  const metric = metrics.find(option => option.key === key) ?? metrics[0]
  // A month close is known once it ends: the one in course has no bar in those numbers.
  const shown = metric?.close ? months.filter(point => !point.running) : months
  const picked = shown.findIndex(point => point.month === month)
  const selected = picked === -1 ? lastClosed(shown) : picked

  return (
    <MetricsSection
      title="Mes a mes"
      hint="Elegí un número y tocá un mes para ver cómo fue."
      help="metricas-mes balance-mes"
      aside={
        metric ? (
          <div className="flex flex-wrap items-center gap-2">
            <AskAssistantButton
              question="¿Cómo viene este mes contra el anterior: pólizas nuevas, renovación, cotizaciones y siniestros?"
              label="Explicame el mes"
            />
            <Button
              variant="default"
              size="xs"
              leftSection={table ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />}
              onClick={() => setFilters({ table: !table })}
            >
              {table ? 'Ver gráfico' : 'Ver tabla'}
            </Button>
            <Button
              variant="default"
              size="xs"
              leftSection={<Download className="size-3.5" />}
              onClick={() => saveBlob(monthlyCsvBlob(months, metrics), 'metricas-mes-a-mes.csv')}
            >
              Descargar CSV
            </Button>
          </div>
        ) : null
      }
    >
      {isLoading ? <Skeleton h={360} radius="md" /> : null}
      {isError ? (
        <PanelState
          kind="error"
          title="No pudimos cargar el mes a mes"
          hint="Revisá tu conexión e intentá de nuevo."
          onRetry={() => void refetch()}
        />
      ) : null}
      {data && !metric ? (
        <PanelState
          kind="empty"
          title="Todavía no hay meses para comparar"
          hint="Se arma solo, a medida que se registra la actividad de la oficina."
        />
      ) : null}
      {metric ? (
        <Reveal>
          <Paper withBorder radius="md" p="md">
            <Crossfade swapKey={table ? 'table' : 'chart'}>
              {table ? (
                <MonthlyTable metrics={metrics} months={months} />
              ) : (
                <>
                  <MetricPicker
                    metrics={metrics}
                    selected={metric}
                    onPick={option => setFilters({ metric: option.key })}
                  />
                  <div className="mt-4">
                    <MonthlyChart
                      metric={metric}
                      months={shown}
                      selected={selected}
                      onPick={index => setFilters({ month: shown[index].month })}
                    />
                  </div>
                  <Text size="xs" c="dimmed" mt="sm" pt="sm" className="border-t border-line-2">
                    <span className="font-medium text-ink">{metric.label}:</span> {metric.explain}
                  </Text>
                </>
              )}
            </Crossfade>
          </Paper>
        </Reveal>
      ) : null}
    </MetricsSection>
  )
}
