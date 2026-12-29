'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Paper, SimpleGrid, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { DashboardData, RenewalPoint } from '@/types/api/dashboard'
import { formatCurrency } from '../lib/asegurados-ui'
import {
  breakdownCards,
  formatCompactMoney,
  formatCount,
  type BreakdownCard,
  type SegmentTone,
} from '../lib/metrics-format'
import { screenHref } from '../lib/panel-screens'
import { CountUp, Reveal } from './metric-motion'

const EASE = [0.16, 1, 0.3, 1] as const

/** green = fine, amber = look at it, red = late; the same in every palette. */
const SEGMENT_TONES: Record<SegmentTone, string> = {
  good: 'bg-emerald-500 dark:bg-emerald-400',
  warn: 'bg-amber-500 dark:bg-amber-400',
  bad: 'bg-red-500 dark:bg-red-400',
  info: 'bg-sky-500 dark:bg-sky-400',
  accent: 'bg-ember',
  muted: 'bg-faint-2',
}

function ChartCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Paper withBorder radius="md" p="md" className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Text fz={14} fw={600}>
            {title}
          </Text>
          {subtitle ? (
            <Text size="xs" c="dimmed" mt={2}>
              {subtitle}
            </Text>
          ) : null}
        </div>
        {action}
      </div>
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </Paper>
  )
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex min-h-[120px] flex-1 items-center justify-center text-center text-[13px] text-muted-foreground">
      {message}
    </div>
  )
}

function ScreenLink({ screen, children }: { screen: string; children: React.ReactNode }) {
  return (
    <Link
      href={screenHref(screen)}
      className="group/link inline-flex shrink-0 items-center gap-1 rounded-sm text-[12px] font-medium text-ember outline-none hover:underline focus-visible:underline"
    >
      {children}
      <ArrowRight className="size-3 transition-transform group-hover/link:translate-x-0.5" aria-hidden />
    </Link>
  )
}

/** One total split by state: a bar whose parts grow into place, and each part named below with its share. */
function Breakdown({ card }: { card: BreakdownCard }) {
  const reduced = useReducedMotion()
  const total = card.segments.reduce((sum, segment) => sum + segment.value, 0)
  if (total === 0) {
    return (
      <>
        <EmptyChart message={card.empty} />
        {card.footnote ? <p className="mt-2 text-[12px] text-muted-foreground">{card.footnote}</p> : null}
      </>
    )
  }
  return (
    <>
      <div className="flex items-baseline gap-2">
        <Text ff="monospace" fz={28} fw={600} lh={1} className="tabular-nums tracking-[-0.02em]">
          <CountUp value={total} format={value => formatCount(Math.round(value))} />
        </Text>
        <Text size="sm" c="dimmed">
          {card.unit}
        </Text>
      </div>

      <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {card.segments.map((segment, i) =>
          segment.value > 0 ? (
            <motion.span
              key={segment.name}
              className={cn('h-full rounded-full', SEGMENT_TONES[segment.tone])}
              initial={reduced ? false : { width: 0 }}
              animate={{ width: `${(segment.value / total) * 100}%` }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.15 + i * 0.08 }}
            />
          ) : null,
        )}
      </div>

      <ul className="mt-3 divide-y divide-line-2">
        {card.segments.map(segment => (
          <li key={segment.name} className="flex items-center gap-2.5 py-[7px] text-[13px]">
            <span
              className={cn('inline-block size-2 shrink-0 rounded-full', SEGMENT_TONES[segment.tone])}
              aria-hidden
            />
            <span className="text-muted-foreground">{segment.name}</span>
            <span className="ml-auto font-mono text-muted-foreground tabular-nums">
              {Math.round((segment.value / total) * 100)}%
            </span>
            <span className="w-14 text-right font-mono font-medium text-ink tabular-nums">
              {formatCount(segment.value)}
            </span>
          </li>
        ))}
      </ul>
      {card.footnote ? <p className="mt-auto pt-2 text-[12px] text-muted-foreground">{card.footnote}</p> : null}
    </>
  )
}

function RenewalRow({
  point,
  index,
  max,
  amounts,
}: {
  point: RenewalPoint
  index: number
  max: number
  amounts: boolean
}) {
  const reduced = useReducedMotion()
  const current = index === 0
  return (
    <li className="grid grid-cols-[2.75rem_1fr_auto] items-center gap-x-3 py-2.5 text-[13px]">
      <span className={cn(current ? 'font-semibold text-ink' : 'text-muted-foreground')}>{point.label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        {point.total > 0 ? (
          <motion.span
            className={cn('block h-full rounded-full', current ? 'bg-amber-500 dark:bg-amber-400' : 'bg-ember')}
            initial={reduced ? false : { width: 0 }}
            // A month with policies never rounds down to an invisible bar.
            animate={{ width: `${Math.max(2, (point.total / max) * 100)}%` }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.1 + index * 0.07 }}
          />
        ) : null}
      </span>
      <span className="flex items-baseline justify-end gap-3 font-mono tabular-nums">
        <span className={cn('w-10 text-right font-medium', point.total === 0 ? 'text-faint' : 'text-ink')}>
          {formatCount(point.total)}
        </span>
        {amounts ? (
          <span className="w-20 text-right text-[12px] text-muted-foreground">
            {point.total === 0 ? '—' : formatCompactMoney(Number(point.premium))}
          </span>
        ) : null}
      </span>
    </li>
  )
}

/**
 * Policies that end in each of the next six months. This month is what to call about now, so it is said in words on
 * the left; the months after it are the list on the right, each with its share of the busiest month.
 */
function Renewals({ data, amounts }: { data: DashboardData; amounts: boolean }) {
  const { premiumAtRisk, timeline } = data.renewals
  const max = Math.max(...timeline.map(point => point.total), 1)
  const total = timeline.reduce((sum, point) => sum + point.total, 0)
  const now = timeline[0]
  return (
    <ChartCard
      title="Próximas renovaciones"
      subtitle="Pólizas que vencen en cada uno de los próximos 6 meses"
      action={<ScreenLink screen="asegurados">Ver asegurados</ScreenLink>}
    >
      {total === 0 || !now ? (
        <EmptyChart message="No hay pólizas por vencer en los próximos 6 meses." />
      ) : (
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-[minmax(0,15rem)_1fr]">
          <div className="flex flex-col justify-center md:border-r md:border-line-2 md:pr-8">
            <Text size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em">
              Vencen este mes
            </Text>
            <Text ff="monospace" fz={40} fw={600} lh={1.05} mt={6} className="tabular-nums tracking-[-0.03em]">
              <CountUp value={now.total} format={value => formatCount(Math.round(value))} />
            </Text>
            <Text size="sm" c="dimmed" mt={4}>
              {now.total === 1 ? 'póliza para renovar' : 'pólizas para renovar'}
              {amounts ? ` · prima ${formatCurrency(now.premium)}` : ''}
            </Text>
            <div className="mt-4 border-t border-line-2 pt-3 text-[12px] text-muted-foreground">
              <span className="font-mono font-medium text-ink tabular-nums">{formatCount(total)}</span> en los 6 meses
              {amounts ? (
                <>
                  {' · '}
                  <span className="font-mono font-medium text-ink tabular-nums">
                    {formatCurrency(premiumAtRisk)}
                  </span>{' '}
                  de prima en juego
                </>
              ) : null}
            </div>
          </div>

          <div>
            <div className="grid grid-cols-[2.75rem_1fr_auto] gap-x-3 pb-1 text-[11px] tracking-[0.06em] text-faint uppercase">
              <span>Mes</span>
              <span />
              <span className="flex justify-end gap-3">
                <span className="w-10 text-right">Pólizas</span>
                {amounts ? <span className="w-20 text-right">Prima</span> : null}
              </span>
            </div>
            <ul className="divide-y divide-line-2">
              {timeline.map((point, index) => (
                <RenewalRow key={point.month} point={point} index={index} max={max} amounts={amounts} />
              ))}
            </ul>
          </div>
        </div>
      )}
    </ChartCard>
  )
}

/** `amounts: false` (the Owner's Inicio): counts only, no premium. */
export function DashboardCharts({ data, amounts = true }: { data: DashboardData; amounts?: boolean }) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <Reveal index={2}>
        <div data-help="metricas-renovaciones">
          <Renewals data={data} amounts={amounts} />
        </div>
      </Reveal>

      <SimpleGrid data-help="metricas-detalle" cols={{ base: 1, md: 2 }} spacing="md">
        {breakdownCards(data).map((card, index) => (
          <Reveal key={card.key} index={index + 3} className="h-full">
            <ChartCard
              title={card.title}
              subtitle={card.subtitle}
              action={<ScreenLink screen={card.screen}>{card.link}</ScreenLink>}
            >
              <Breakdown card={card} />
            </ChartCard>
          </Reveal>
        ))}
      </SimpleGrid>
    </div>
  )
}
