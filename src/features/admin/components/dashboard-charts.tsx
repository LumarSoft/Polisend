'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Paper, SimpleGrid, Text, Tooltip } from '@mantine/core'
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

const BAR_AREA = 168

function RenewalBar({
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
  // A month with policies never rounds down to an invisible bar.
  const height = point.total === 0 ? 2 : Math.max(6, (point.total / max) * BAR_AREA)
  return (
    <Tooltip
      withArrow
      label={
        <div className="text-[12px]">
          <div className="font-medium">
            {point.label} · {formatCount(point.total)} {point.total === 1 ? 'póliza vence' : 'pólizas vencen'}
          </div>
          {amounts ? <div className="opacity-80">Prima {formatCurrency(point.premium)}</div> : null}
        </div>
      }
    >
      <li className="group/bar flex min-w-0 flex-1 cursor-default flex-col items-center">
        <div className="flex w-full flex-col items-center justify-end" style={{ height: BAR_AREA + 22 }}>
          <motion.span
            className={cn('mb-1 font-mono text-[12px] font-medium tabular-nums', current ? 'text-ink' : 'text-ink-2')}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.45 + index * 0.07 }}
          >
            {formatCount(point.total)}
          </motion.span>
          <motion.div
            className={cn(
              'w-full max-w-20 rounded-t-[5px] transition-opacity group-hover/bar:opacity-80',
              point.total === 0 ? 'bg-line-2' : current ? 'bg-red-500 dark:bg-red-400' : 'bg-ember',
            )}
            initial={reduced ? false : { height: 0 }}
            animate={{ height }}
            transition={{ duration: 0.7, ease: EASE, delay: index * 0.07 }}
          />
        </div>
        <div className="mt-2 w-full border-t border-line-2 pt-2 text-center">
          <div className={cn('text-[12px]', current ? 'font-semibold text-ink' : 'text-muted-foreground')}>
            {point.label}
          </div>
          {amounts ? (
            <div className="mt-0.5 truncate font-mono text-[11px] text-faint tabular-nums">
              {formatCompactMoney(Number(point.premium))}
            </div>
          ) : null}
        </div>
      </li>
    </Tooltip>
  )
}

/** Policies that end in each of the next six months: who to call before the policy lapses, this month first. */
function Renewals({ data, amounts }: { data: DashboardData; amounts: boolean }) {
  const { premiumAtRisk, timeline } = data.renewals
  const max = Math.max(...timeline.map(point => point.total), 1)
  const total = timeline.reduce((sum, point) => sum + point.total, 0)
  return (
    <ChartCard
      title="Próximas renovaciones"
      subtitle={
        amounts
          ? `${formatCount(total)} pólizas vencen en los próximos 6 meses · prima en juego ${formatCurrency(premiumAtRisk)}`
          : `${formatCount(total)} pólizas vencen en los próximos 6 meses`
      }
      action={<ScreenLink screen="asegurados">Ver asegurados</ScreenLink>}
    >
      {total === 0 ? (
        <EmptyChart message="No hay pólizas por vencer en los próximos 6 meses." />
      ) : (
        <>
          <ul className="flex items-end gap-2 sm:gap-4">
            {timeline.map((point, index) => (
              <RenewalBar key={point.month} point={point} index={index} max={max} amounts={amounts} />
            ))}
          </ul>
          <div className="mt-3 flex items-center gap-4 text-[12px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-full bg-red-500 dark:bg-red-400" aria-hidden />
              Este mes: lo primero para llamar
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-full bg-ember" aria-hidden />
              Próximos meses
            </span>
          </div>
        </>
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
