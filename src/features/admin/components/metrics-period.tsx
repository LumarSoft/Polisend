'use client'

import { Paper, Skeleton, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { DashboardPulse, PulseActivity, PulseChats, PulseFigure } from '@/types/api/dashboard'
import { describeMetricChange, formatCount, formatPercent, plural, shareOf } from '../lib/metrics-format'
import { Crossfade } from './crossfade'
import { ChangeChip, CountUp, GrowBar, useSeen } from './metric-motion'
import { EmptyMetric, MetricCard, MetricsSection } from './metrics-section'

const BEFORE = 'contra los 30 días anteriores'

/**
 * The renewal rate as people say it: of every 100 policies that ended, how many went on. Under 100 there is one dot per
 * policy instead, so three out of four are never drawn as 75.
 */
function Renewed({ activity }: { activity: PulseActivity }) {
  const { ref, seen } = useSeen<HTMLDivElement>()
  const ended = activity.endedPolicies.current
  const renewed = activity.renewedPolicies.current
  const rate = activity.renewalRate.current
  if (ended == null || renewed == null || rate == null) {
    return (
      <EmptyMetric>{ended === 0 ? 'No terminó ninguna póliza en estos días.' : 'Sin dato del período.'}</EmptyMetric>
    )
  }
  const dots = Math.min(100, ended)
  // Only a rate of 100 fills them all.
  const filled = ended <= 100 ? renewed : renewed < ended ? Math.min(99, Math.round(rate)) : 100
  const change = describeMetricChange(rate, activity.renewalRate.previous, { unit: 'points' })
  return (
    <div className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-4">
      <div ref={ref} aria-hidden className="grid shrink-0 grid-cols-10 gap-1.5">
        {Array.from({ length: dots }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-3 rounded-full transition-[opacity,scale] duration-300 ease-out motion-reduce:transition-none',
              i < filled ? 'bg-ember' : 'bg-line',
              seen ? 'scale-100 opacity-100' : 'scale-[0.2] opacity-0',
            )}
            style={{ transitionDelay: `${100 + i * 8}ms` }}
          />
        ))}
      </div>
      <div className="min-w-[9rem] flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <Text span fz={30} fw={600} lh={1.05} className="tracking-[-0.03em]">
            <CountUp value={rate} format={formatPercent} />
          </Text>
          {change && <ChangeChip change={change} against={BEFORE} />}
        </span>
        <Text size="sm" mt={8} className="text-pretty">
          {ended > 100
            ? `De cada 100 pólizas que terminaron, ${filled} siguen con una renovación.`
            : `Cada punto es una póliza que terminó. Las pintadas siguen con una renovación.`}
        </Text>
        <Text size="xs" c="dimmed" mt={6}>
          {formatCount(renewed)} de {formatCount(ended)} en total
        </Text>
      </div>
    </div>
  )
}

/** A count of the period over the same count of the 30 days before, on one scale. */
function Against({ figure, empty }: { figure: PulseFigure; empty: string }) {
  const { current, previous } = figure
  if (current == null) return <EmptyMetric>Sin dato del período.</EmptyMetric>
  if (current === 0 && !previous) return <EmptyMetric>{empty}</EmptyMetric>
  const change = describeMetricChange(current, previous)
  const max = Math.max(current, previous ?? 0)
  const rows = [
    { name: 'Estos 30 días', value: current, tone: 'bg-ember' },
    ...(previous == null ? [] : [{ name: '30 anteriores', value: previous, tone: 'bg-faint-2' }]),
  ]
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <Text span fz={30} fw={600} lh={1.05} className="tracking-[-0.03em]">
          <CountUp value={current} format={formatCount} />
        </Text>
        {change && <ChangeChip change={change} against={BEFORE} />}
      </span>
      <ul className="flex flex-col gap-1.5 text-[12px]">
        {rows.map((row, index) => (
          <li key={row.name} className="grid grid-cols-[5.75rem_1fr_2.5rem] items-center gap-2">
            <span className="text-muted-foreground">{row.name}</span>
            <span className="h-2">
              <GrowBar share={shareOf(row.value, max)} index={index} className={cn('rounded-r-[4px]', row.tone)} />
            </span>
            <span className="text-right font-medium text-ink tabular-nums">{formatCount(row.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Three plain counts of the same chats. Not a share "solved by the bot": nothing records whether a chat was solved. */
function Chats({ chats }: { chats: PulseChats }) {
  if (chats.active === 0) return <EmptyMetric>Ningún cliente escribió en estos días.</EmptyMetric>
  const rows = [
    { name: `${plural(chats.active, 'Chat', 'Chats')} de clientes`, value: chats.active },
    { name: 'El bot respondió', value: chats.answeredByBot },
    { name: 'El cliente pidió una persona', value: chats.askedForPerson },
  ]
  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <ul className="flex flex-col gap-3.5">
        {rows.map((row, index) => (
          <li key={row.name}>
            <span className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className={index === 0 ? 'font-medium text-ink' : 'text-muted-foreground'}>{row.name}</span>
              <span className="text-[17px] font-semibold text-ink tabular-nums">
                <CountUp value={row.value} format={formatCount} />
              </span>
            </span>
            <span className="mt-1.5 block h-2 overflow-hidden rounded-r-[4px] bg-muted">
              <GrowBar share={shareOf(row.value, chats.active)} index={index} className="rounded-r-[4px] bg-ember" />
            </span>
          </li>
        ))}
      </ul>
      <Text size="xs" c="dimmed">
        Un mismo chat puede estar en las tres barras.
      </Text>
    </div>
  )
}

const COLUMNS = 'grid gap-3 md:grid-cols-2 xl:grid-cols-[1.25fr_1fr_1fr]'

function PeriodSkeleton() {
  return (
    <div className={COLUMNS}>
      <Skeleton radius="md" className="h-[226px] md:max-lg:h-[337px] lg:h-full" />
      <div className="grid gap-3">
        <Skeleton radius="md" className="h-[146px] md:max-lg:h-[163px]" />
        <Skeleton radius="md" className="h-[146px] md:max-lg:h-[163px]" />
      </div>
      <Skeleton radius="md" className="h-[238px] md:max-xl:col-span-2 xl:h-full" />
    </div>
  )
}

/** What happened in the last 30 days. Its own request, so today's numbers never wait for it. */
export function MetricsPeriod({
  pulse,
  isLoading,
  isError,
}: {
  pulse?: DashboardPulse
  isLoading: boolean
  isError: boolean
}) {
  if (isError || (!isLoading && !pulse)) return null
  const activity = pulse?.activity
  const chats = pulse?.chats
  return (
    <MetricsSection
      title="Últimos 30 días"
      hint={
        activity
          ? `Del ${activity.from} al ${activity.to}. Las flechas comparan ${BEFORE}.`
          : `Lo que pasó en la oficina. Las flechas comparan ${BEFORE}.`
      }
      help="metricas-actividad"
    >
      <Crossfade swapKey={pulse ? 'ready' : 'loading'}>
        {pulse ? (
          <div className={COLUMNS}>
            {activity ? (
              <>
                <div className="h-full">
                  <MetricCard
                    title="Renovación"
                    explain="De las pólizas que terminaron en estos días, cuántas siguen en otra póliza. Si la compañía todavía no informó una renovación, figura como no renovada."
                  >
                    <Renewed activity={activity} />
                  </MetricCard>
                </div>
                <div className="grid gap-3">
                  <div className="h-full">
                    <MetricCard
                      title="Pólizas nuevas"
                      explain="Pólizas que empezaron en estos días y no continúan una anterior: las renovaciones no cuentan."
                    >
                      <Against figure={activity.newPolicies} empty="No entró ninguna póliza nueva." />
                    </MetricCard>
                  </div>
                  <div className="h-full">
                    <MetricCard
                      title="Solicitudes"
                      explain="Pedidos de cobertura y de contacto que entraron por WhatsApp o por la web."
                    >
                      <Against figure={activity.requests} empty="No entró ninguna solicitud." />
                    </MetricCard>
                  </div>
                </div>
              </>
            ) : (
              <Paper withBorder radius="md" p="md">
                <Text size="sm" c="dimmed">
                  La actividad del período está tardando en calcularse. Volvé a abrir Métricas en un minuto.
                </Text>
              </Paper>
            )}
            {chats ? (
              <div className="h-full md:max-xl:col-span-2">
                <MetricCard
                  title="WhatsApp"
                  explain="Chats en los que escribió un cliente, cada uno contado una vez. Lo que la oficina contesta desde su teléfono no cuenta como respuesta del bot."
                >
                  <Chats chats={chats} />
                </MetricCard>
              </div>
            ) : null}
          </div>
        ) : (
          <PeriodSkeleton />
        )}
      </Crossfade>
    </MetricsSection>
  )
}
