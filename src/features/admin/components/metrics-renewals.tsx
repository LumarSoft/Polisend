'use client'

import { Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { DashboardData, RenewalPoint } from '@/types/api/dashboard'
import { formatCurrency } from '../lib/asegurados-ui'
import { formatCompactMoney, formatCount, plural } from '../lib/metrics-format'
import { CountUp, GrowBar, Reveal } from './metric-motion'
import { EmptyMetric, MetricCard, MetricsSection, ScreenLink } from './metrics-section'

const TO_RENEW = 'bg-ember'
const RENEWED = 'bg-faint-2'

const toRenew = (point: RenewalPoint) => point.total - (point.renewed ?? 0)

function Key({ tone, children }: { tone: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2 rounded-full', tone)} />
      {children}
    </span>
  )
}

function MonthRow({
  point,
  index,
  max,
  amounts,
  known,
}: {
  point: RenewalPoint
  index: number
  max: number
  amounts: boolean
  known: boolean
}) {
  const pending = toRenew(point)
  return (
    <tr className="border-t border-line-2">
      <th
        scope="row"
        className={cn(
          'py-2.5 pr-3 text-left',
          index === 0 ? 'font-semibold text-ink' : 'font-normal text-muted-foreground',
        )}
      >
        {point.label}
      </th>
      <td className="w-full py-2.5" aria-hidden>
        <span className="flex h-3 gap-0.5">
          {pending > 0 ? (
            <GrowBar
              share={(pending / max) * 100}
              index={index}
              className={cn('min-w-1', TO_RENEW, point.renewed ? '' : 'rounded-r-[4px]')}
            />
          ) : null}
          {point.renewed ? (
            <GrowBar
              share={(point.renewed / max) * 100}
              index={index + 1}
              className={cn('min-w-1 rounded-r-[4px]', RENEWED)}
            />
          ) : null}
        </span>
      </td>
      <td className="py-2.5 pl-4 text-right font-medium text-ink tabular-nums">{formatCount(pending)}</td>
      {known ? (
        <td className="py-2.5 pl-4 text-right text-muted-foreground tabular-nums">{formatCount(point.renewed ?? 0)}</td>
      ) : null}
      {amounts ? (
        <td className="py-2.5 pl-4 text-right whitespace-nowrap text-muted-foreground tabular-nums max-sm:hidden">
          {pending === 0 ? '—' : formatCompactMoney(Number(point.premium))}
        </td>
      ) : null}
    </tr>
  )
}

/** The policies in force that end in each of the next six months, and which of them the office still has to renew. */
export function MetricsRenewals({ data, amounts }: { data: DashboardData; amounts: boolean }) {
  const { timeline } = data.renewals
  // An older API does not say which ones are renewed.
  const known = timeline.some(point => point.renewed != null)
  const max = Math.max(...timeline.map(point => point.total), 1)
  const total = timeline.reduce((sum, point) => sum + point.total, 0)
  const pending = timeline.reduce((sum, point) => sum + toRenew(point), 0)
  const now = timeline[0]
  return (
    <MetricsSection
      title="Lo que viene"
      hint="Pólizas vigentes que terminan en los próximos 6 meses."
      help="metricas-renovaciones"
    >
      <Reveal>
        <MetricCard
          title="Próximos vencimientos"
          explain="Solo pólizas vigentes: las anuladas y las que ya terminaron no cuentan. Se dan por renovadas las que ya tienen emitida la póliza que sigue."
          action={<ScreenLink screen="asegurados">Ver asegurados</ScreenLink>}
        >
          {total === 0 || !now ? (
            <EmptyMetric>No hay pólizas por vencer en los próximos 6 meses.</EmptyMetric>
          ) : (
            <div className="grid gap-x-8 gap-y-5 md:grid-cols-[minmax(0,15rem)_1fr]">
              <div className="flex flex-col justify-center md:border-r md:border-line-2 md:pr-8">
                <Text size="sm" c="dimmed">
                  Este mes quedan por renovar
                </Text>
                <Text fz={40} fw={600} lh={1.05} mt={4} className="tracking-[-0.03em]">
                  <CountUp value={toRenew(now)} format={formatCount} />
                </Text>
                <Text size="sm" c="dimmed" mt={6} className="text-pretty">
                  {known
                    ? `de ${formatCount(now.total)} ${plural(now.total, 'que vence', 'que vencen')} de acá a fin de mes`
                    : plural(now.total, 'póliza', 'pólizas')}
                </Text>
                <div className="mt-4 border-t border-line-2 pt-3 text-[12px] text-pretty text-muted-foreground">
                  En los 6 meses: <span className="font-medium text-ink tabular-nums">{formatCount(pending)}</span> por
                  renovar
                  {amounts ? (
                    <>
                      , con{' '}
                      <span className="font-medium text-ink tabular-nums">
                        {formatCurrency(data.renewals.premiumAtRisk)}
                      </span>{' '}
                      de prima
                    </>
                  ) : null}
                </div>
              </div>

              <div className="min-w-0">
                {known ? (
                  <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
                    <Key tone={TO_RENEW}>Por renovar</Key>
                    <Key tone={RENEWED}>Ya renovadas</Key>
                  </div>
                ) : null}
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="text-[11.5px] text-muted-foreground [&>th]:pb-1.5 [&>th]:font-normal">
                      <th scope="col" className="text-left">
                        Mes
                      </th>
                      <td aria-hidden />
                      <th scope="col" className="pl-4 text-right leading-tight sm:whitespace-nowrap">
                        Por renovar
                      </th>
                      {known ? (
                        <th scope="col" className="pl-4 text-right leading-tight">
                          Renovadas
                        </th>
                      ) : null}
                      {amounts ? (
                        <th scope="col" className="pl-4 text-right leading-tight whitespace-nowrap max-sm:hidden">
                          Prima por renovar
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {timeline.map((point, index) => (
                      <MonthRow
                        key={point.month}
                        point={point}
                        index={index}
                        max={max}
                        amounts={amounts}
                        known={known}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </MetricCard>
      </Reveal>
    </MetricsSection>
  )
}
