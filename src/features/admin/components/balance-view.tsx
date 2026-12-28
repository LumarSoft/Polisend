'use client'

import dynamic from 'next/dynamic'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  Minus,
  ShieldCheck,
} from 'lucide-react'
import { ActionIcon, Button, Group, Paper, Select, SimpleGrid, Skeleton, Table, Text } from '@mantine/core'
import { saveBlob } from '@/lib/download'
import { cn } from '@/lib/utils'
import type { BalanceMetricKey, BalanceMonth } from '@/types/api/balance'
import { useSupport } from '../context/support-context'
import { useBalance } from '../hooks/use-balance'
import { useIsPhone } from '../hooks/use-is-phone'
import { useRole } from '../hooks/use-role'
import { useScopeFilterState } from '../hooks/use-scope-filter-state'
import { useAddressFilters } from '../hooks/use-address'
import { monthParam, numberChoice } from '../lib/address-params'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import {
  BACKFILL_NOTE,
  BALANCE_METRIC_INFO,
  BALANCE_SECTIONS,
  balanceCsvBlob,
  describeChange,
  formatBalanceValue,
  periodLabel,
  type BalanceMetricInfo,
  type ChangeTone,
} from '../lib/balance-format'
import { RequirePrincipal } from './require-principal'
import { SectionScopeFilter } from './section-scope-filter'
import { AskAssistantButton } from './assistant-launcher'
import { Crossfade, listState } from './crossfade'
import { PageContainer, PageHeader, PanelState, StatStrip } from './panel-ui'

// Recharts is heavy and never needed on first paint — load it lazily.
const BalanceCharts = dynamic(() => import('./balance-charts').then(m => m.BalanceCharts), {
  ssr: false,
  loading: () => (
    <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md" mt="md">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} h={340} radius="md" />
      ))}
    </SimpleGrid>
  ),
})

const MONTHS = [6, 12, 24]
const MONTH_OPTIONS = MONTHS.map(n => ({ value: String(n), label: `Últimos ${n} meses` }))
const ADDRESS_FILTERS = { months: numberChoice('meses', MONTHS, 12) }
/** The last month's numbers shown on top. */
const HIGHLIGHTS: BalanceMetricKey[] = ['policiesInForce', 'policiesNew', 'quotes', 'claimsBlocked']

const TONE_COLORS: Record<ChangeTone, string> = {
  good: 'green',
  bad: 'red',
  neutral: 'dimmed',
}

const infoOf = (key: BalanceMetricKey) => BALANCE_METRIC_INFO.find(info => info.key === key) as BalanceMetricInfo

function Change({ info, month }: { info: BalanceMetricInfo; month: BalanceMonth }) {
  const change = describeChange(info, month.metrics[info.key])
  if (!change) return null
  const Icon = change.direction === 'up' ? ArrowUpRight : change.direction === 'down' ? ArrowDownRight : Minus
  return (
    <Text
      span
      c={TONE_COLORS[change.tone]}
      className="inline-flex items-center gap-0.5 font-mono text-[11.5px] tabular-nums"
      title="Contra el mes anterior"
    >
      <Icon className="size-3.5" aria-hidden />
      {change.text}
    </Text>
  )
}

function NoData() {
  return (
    <Text span size="xs" c="dimmed" fs="italic" ff="inherit">
      sin dato
    </Text>
  )
}

function Highlights({ month }: { month: BalanceMonth }) {
  return (
    <StatStrip
      className="mt-3"
      stats={HIGHLIGHTS.map(key => {
        const info = infoOf(key)
        const value = month.metrics[key].value
        return {
          key,
          label: info.label,
          value: value == null ? <NoData /> : formatBalanceValue(info, value),
          hint: <Change info={info} month={month} />,
        }
      })}
    />
  )
}

function MonthHeader({ month }: { month: BalanceMonth }) {
  return (
    <Table.Th scope="col" miw={124} ta="right" className="align-bottom">
      <div className="font-mono text-[12px] text-ink normal-case tabular-nums">{periodLabel(month.period)}</div>
      {!month.recorded ? (
        <div className="text-[11px] font-normal text-muted-foreground normal-case">sin balance</div>
      ) : month.backfilled ? (
        <Text span c="yellow" display="block" className="text-[11px] font-normal normal-case" title={BACKFILL_NOTE}>
          reconstruido
        </Text>
      ) : null}
    </Table.Th>
  )
}

function BalanceTable({ months }: { months: BalanceMonth[] }) {
  // Newest first: the month just closed is the one read most.
  const columns = [...months].reverse()
  return (
    <Paper withBorder radius="md" mt="md" className="overflow-hidden">
      <Table.ScrollContainer minWidth={220 + columns.length * 124}>
        <Table fz={13} verticalSpacing={8} horizontalSpacing="sm" className="border-collapse">
          <Table.Thead className="bg-secondary/40">
            <Table.Tr className="text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium">
              <Table.Th scope="col" miw={220} className="sticky left-0 z-10 bg-card">
                <span className="sr-only">Métrica</span>
              </Table.Th>
              {columns.map(month => (
                <MonthHeader key={month.period} month={month} />
              ))}
            </Table.Tr>
          </Table.Thead>
          {BALANCE_SECTIONS.map(section => (
            <Table.Tbody key={section.title}>
              <Table.Tr className="bg-secondary/60">
                <Table.Th
                  scope="rowgroup"
                  colSpan={columns.length + 1}
                  className="sticky left-0 text-[11px] font-medium tracking-wide text-ember-2 uppercase"
                >
                  {section.title}
                </Table.Th>
              </Table.Tr>
              {section.metrics.map(info => (
                <Table.Tr key={info.key}>
                  <Table.Th
                    scope="row"
                    pl={info.sub ? 32 : undefined}
                    className="sticky left-0 z-10 bg-card text-left font-normal"
                  >
                    <div className={cn('text-ink', info.sub ? 'text-[12.5px] text-ink-3' : 'font-medium')}>
                      {info.label}
                    </div>
                    {info.hint && <div className="text-[11.5px] text-muted-foreground">{info.hint}</div>}
                  </Table.Th>
                  {columns.map(month => {
                    const value = month.metrics[info.key].value
                    return (
                      <Table.Td key={month.period} ta="right" className="align-top">
                        {value == null ? (
                          <NoData />
                        ) : (
                          <div className="font-mono text-ink tabular-nums">{formatBalanceValue(info, value)}</div>
                        )}
                        <Change info={info} month={month} />
                      </Table.Td>
                    )
                  })}
                </Table.Tr>
              ))}
            </Table.Tbody>
          ))}
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}

const PHONE_FILTERS = { month: monthParam('mes') }

/** A phone has room for one month: the one picked, with arrows to the ones next to it. */
function BalanceByMonth({ months, latest }: { months: BalanceMonth[]; latest: BalanceMonth }) {
  const { active: support } = useSupport()
  const [{ month: picked }, setFilters] = useAddressFilters(PHONE_FILTERS)
  const pick = (period: string | null) => period && setFilters({ month: period === latest.period ? null : period })
  // The one picked can be out of a shorter range, or of another productor's months.
  const month = months.find(m => m.period === picked) ?? latest
  const at = months.indexOf(month)
  const step = (label: string, to: BalanceMonth | undefined, Icon: typeof ChevronLeft) => (
    <ActionIcon
      variant="subtle"
      color="gray"
      size={44}
      aria-label={label}
      title={label}
      disabled={!to}
      onClick={() => pick(to?.period ?? null)}
    >
      <Icon className="size-5" />
    </ActionIcon>
  )

  return (
    <Paper withBorder radius="md" mt="md" data-help="balance-mes">
      <Group
        gap={4}
        wrap="nowrap"
        p={6}
        className={cn(
          'z-[5] rounded-t-md border-b border-line-2 bg-card',
          // Under the panel's header. The support notice makes that one taller: then it scrolls away.
          !support && 'sticky top-[52px]',
        )}
      >
        {step('Mes anterior', months[at - 1], ChevronLeft)}
        <Select
          aria-label="Mes"
          size="md"
          className="flex-1"
          classNames={{ input: 'text-center font-medium' }}
          data={[...months].reverse().map(m => ({ value: m.period, label: periodLabel(m.period) }))}
          allowDeselect={false}
          value={month.period}
          onChange={pick}
        />
        {step('Mes siguiente', months[at + 1], ChevronRight)}
      </Group>
      <Crossfade swapKey={month.period}>
        {!month.recorded ? (
          <Text size="xs" c="dimmed" px="md" pt="sm">
            Este mes quedó sin balance.
          </Text>
        ) : month.backfilled ? (
          <Text size="xs" c="yellow" px="md" pt="sm">
            Reconstruido: {BACKFILL_NOTE.charAt(0).toLowerCase() + BACKFILL_NOTE.slice(1)}
          </Text>
        ) : null}
        {BALANCE_SECTIONS.map(section => (
          <section key={section.title} className="border-t border-line-2 first:border-t-0">
            <h3 className="px-4 pt-4 pb-1 text-[11px] font-medium tracking-wide text-ember-2 uppercase">
              {section.title}
            </h3>
            <dl className="divide-y divide-line-2">
              {section.metrics.map(info => {
                const value = month.metrics[info.key].value
                return (
                  <div
                    key={info.key}
                    className={cn('flex items-start justify-between gap-4 px-4 py-2.5', info.sub && 'pl-7')}
                  >
                    <dt>
                      <span className={cn('text-[13px]', info.sub ? 'text-ink-3' : 'font-medium text-ink')}>
                        {info.label}
                      </span>
                      {info.hint && <span className="block text-[11.5px] text-muted-foreground">{info.hint}</span>}
                    </dt>
                    <dd className={cn('shrink-0 text-right', info.sub && 'flex flex-row-reverse items-center gap-2')}>
                      {value == null ? (
                        <NoData />
                      ) : (
                        <span className="block font-mono text-[14px] font-medium text-ink tabular-nums">
                          {formatBalanceValue(info, value)}
                        </span>
                      )}
                      <Change info={info} month={month} />
                    </dd>
                  </div>
                )
              })}
            </dl>
          </section>
        ))}
      </Crossfade>
    </Paper>
  )
}

function BalanceContent() {
  // Opens on the office line for a SuperAdmin; see useScopeFilterState.
  const [scope, setScope] = useScopeFilterState()
  const [{ months }, setFilters] = useAddressFilters(ADDRESS_FILTERS)
  const tenantEnabled = useTenantQueriesEnabled()
  const { data, isLoading, isError, refetch } = useBalance({ months, ...scope }, tenantEnabled)
  const recorded = data?.months.filter(month => month.recorded) ?? []
  const latest = recorded.at(-1)
  const phone = useIsPhone()

  return (
    <PageContainer>
      <PageHeader
        title="Cómo viene cada mes"
        icon={CalendarRange}
        description="El cierre de cada mes: cartera, cobranzas, siniestros, ventas y atención. Las flechas comparan con el mes anterior; verde es buena noticia y rojo es para mirar."
        actions={
          <>
            <SectionScopeFilter value={scope} onChange={setScope} />
            <Select
              aria-label="Meses a mostrar"
              size="sm"
              w={170}
              data={MONTH_OPTIONS}
              allowDeselect={false}
              value={String(months)}
              onChange={value => value && setFilters({ months: Number(value) })}
            />
            <Button
              variant="default"
              disabled={!recorded.length}
              onClick={() => data && saveBlob(balanceCsvBlob(data.months), 'balance-mensual.csv')}
              leftSection={<Download className="size-4" />}
            >
              Descargar CSV
            </Button>
          </>
        }
      >
        <AskAssistantButton
          question="¿Cómo viene este mes contra el anterior: pólizas nuevas, terminadas y renovación, cotizaciones y deuda?"
          label="Explicame el mes"
          className="mt-3"
        />
      </PageHeader>

      <RequirePrincipal showFilter={false}>
        <Crossfade swapKey={listState({ isLoading, isError, isEmpty: !recorded.length })}>
          {isLoading ? <Skeleton h={98} radius="md" /> : null}

          {isError ? (
            <PanelState
              kind="error"
              title="No pudimos cargar el balance"
              hint="Revisá tu conexión e intentá de nuevo."
              onRetry={() => void refetch()}
            />
          ) : null}

          {data && !recorded.length ? (
            <PanelState
              kind="empty"
              title="Todavía no hay balances"
              hint="El balance de cada mes se arma el día 1 del mes siguiente. Cuando esté el primero lo vas a ver acá."
            />
          ) : null}

          {data && latest ? (
            <>
              <Text size="xs" c="dimmed">
                Último cierre:{' '}
                <Text span inherit fw={500} c="var(--mantine-color-text)">
                  {periodLabel(latest.period)}
                </Text>
              </Text>
              <Highlights month={latest} />
              <BalanceCharts months={data.months} />
              {phone ? <BalanceByMonth months={data.months} latest={latest} /> : <BalanceTable months={data.months} />}
              <Text size="xs" c="dimmed" mt="sm">
                <span className="italic">sin dato</span>: ese mes no se registró. Los meses marcados{' '}
                <Text span inherit c="yellow">
                  reconstruido
                </Text>{' '}
                se armaron después con lo que quedó registrado: la deuda, las cuotas, los siniestros abiertos, las
                solicitudes cerradas y la prima vigente de ese cierre no se pueden saber.
              </Text>
            </>
          ) : null}
        </Crossfade>
      </RequirePrincipal>
    </PageContainer>
  )
}

/** The monthly balance is the SuperAdmin's alone: an ADMIN gets this notice (and a 403 from the API). */
export function BalanceView() {
  const { canManageOrg, isLoading } = useRole()
  if (isLoading) return null
  if (!canManageOrg) {
    return (
      <PageContainer width="narrow" className="py-16">
        <PanelState
          kind="empty"
          icon={ShieldCheck}
          title="Acceso restringido"
          hint="Solo el SuperAdmin de la organización puede ver el balance mensual."
        />
      </PageContainer>
    )
  }
  return <BalanceContent />
}
