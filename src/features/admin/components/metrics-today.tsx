'use client'

import Link from 'next/link'
import { ArrowUpRight, CalendarClock, FileText, ShieldAlert, ShieldCheck, type LucideIcon } from 'lucide-react'
import { Paper, Skeleton, Text, ThemeIcon } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { DashboardData, DashboardPulse, LateDebtAge } from '@/types/api/dashboard'
import { formatCurrency } from '../lib/asegurados-ui'
import { DEBT_AGES, formatCount, plural, trendOf, type MetricTrend } from '../lib/metrics-format'
import { screenHref } from '../lib/panel-screens'
import { AskAssistantButton } from './assistant-launcher'
import { ChangeChip, CountUp, FadeIn, GrowBar, Sparkline } from './metric-motion'
import { MetricCard, MetricsSection, ScreenLink } from './metrics-section'
import type { PanelColor } from './panel-ui'

interface Headline {
  key: string
  label: string
  value: number
  hint: string
  icon: LucideIcon
  color: PanelColor
  /** Null while its history is not here: its room is kept. Absent on a number that has none. */
  trend?: MetricTrend | null
  /** A part of the number, drawn as a bar under it (`hint` says it in words). */
  progress?: number
  /** A `SCREENS` id: where the list behind the number is. */
  screen?: string
  /** What the assistant is asked from the card's corner. */
  ask: string
}

/** The Owner has no Solicitudes or Siniestros in its menu: those two cards are a number and not a way in. */
function buildHeadlines(
  data: DashboardData,
  { pulse, trends, isOwner }: { pulse?: DashboardPulse; trends: boolean; isOwner: boolean },
): Headline[] {
  const { kpis, portfolio } = data
  const expiring = portfolio.expiringSoon
  const renewed = portfolio.expiringSoonRenewed
  return [
    {
      key: 'polizas',
      label: 'Pólizas vigentes',
      value: portfolio.inForce,
      hint: `De ${formatCount(kpis.insuredClients)} ${plural(kpis.insuredClients, 'asegurado', 'asegurados')}`,
      icon: ShieldCheck,
      color: 'violet',
      trend: trends ? trendOf(pulse, portfolio.inForce, day => day.policiesInForce, 'up') : undefined,
      screen: 'asegurados',
      ask: '¿Cómo viene la cartera: pólizas vigentes, negocio nuevo y renovación del mes?',
    },
    {
      key: 'vencen',
      label: 'Vencen en 30 días',
      value: expiring,
      hint:
        expiring === 0
          ? 'Ninguna por ahora'
          : renewed == null
            ? 'Pólizas vigentes que terminan'
            : `${formatCount(renewed)} ya ${plural(renewed, 'renovada', 'renovadas')} · ${formatCount(expiring - renewed)} por renovar`,
      icon: CalendarClock,
      color: 'blue',
      progress: renewed == null || expiring === 0 ? undefined : (renewed / expiring) * 100,
      screen: 'asegurados',
      ask: '¿Qué pólizas vencen en los próximos 30 días y todavía no se renovaron?',
    },
    {
      key: 'solicitudes',
      label: 'Solicitudes sin contactar',
      value: kpis.newRequests,
      hint: kpis.newRequests === 0 ? 'Ninguna espera respuesta' : 'Esperan el primer contacto',
      icon: FileText,
      color: 'green',
      screen: isOwner ? undefined : 'solicitudes',
      ask: '¿Qué solicitudes nuevas hay y cuáles conviene atender primero?',
    },
    {
      key: 'siniestros',
      label: 'Siniestros sin resolver',
      value: kpis.openClaims,
      hint: 'Según el estado cargado en cada uno',
      icon: ShieldAlert,
      color: 'yellow',
      trend: trends ? trendOf(pulse, kpis.openClaims, day => day.claimsOpen, 'down') : undefined,
      screen: isOwner ? undefined : 'siniestros',
      ask: '¿Qué siniestros abiertos necesitan atención y qué falta en cada uno?',
    },
  ]
}

/** How the number moved, on a line that is there before the answer that fills it. */
function TrendNote({ trend, className }: { trend: MetricTrend | null; className?: string }) {
  return (
    <span className={cn('flex h-5 items-center', className)}>
      {trend?.change && (
        <FadeIn className="inline-flex items-center gap-1.5">
          <ChangeChip change={trend.change} against={trend.since} />
          <span className="text-[11px] text-muted-foreground">{trend.since}</span>
        </FadeIn>
      )}
    </span>
  )
}

function HeadlineCard({ headline }: { headline: Headline }) {
  const { label, value, hint, icon: Icon, color, trend, progress, screen, ask } = headline
  return (
    <Paper
      withBorder
      radius="md"
      className={cn(
        'group/metric relative flex h-full flex-col overflow-hidden transition-[border-color,box-shadow,translate] duration-200',
        screen && 'focus-within:border-ember-ring hover:-translate-y-0.5 hover:border-ember-ring hover:shadow-md',
      )}
    >
      <div className="flex flex-1 flex-col px-4 pt-3.5 pb-3">
        {/* Two lines of room for every name, so the four numbers of a row sit at the same height. */}
        <div className="flex items-center gap-2 sm:min-h-9">
          <ThemeIcon variant="light" color={color} size={24} radius="sm">
            <Icon className="size-3.5" />
          </ThemeIcon>
          <Text size="sm" c="dimmed" fw={500} lh={1.3} lineClamp={2}>
            {screen ? (
              // The whole card is the link: its box is stretched over it.
              <Link href={screenHref(screen)} className="outline-none after:absolute after:inset-0">
                {label}
              </Link>
            ) : (
              label
            )}
          </Text>
          <span className="relative z-10 ml-auto flex items-center gap-1">
            <span className="opacity-0 transition-opacity group-hover/metric:opacity-100 focus-within:opacity-100 touch:hidden">
              <AskAssistantButton
                question={ask}
                label={`Preguntarle al asistente por ${label.toLowerCase()}`}
                variant="icon"
              />
            </span>
            {screen && (
              <ArrowUpRight
                aria-hidden
                className="pointer-events-none size-4 text-faint transition-[color,translate] duration-200 group-hover/metric:translate-x-0.5 group-hover/metric:-translate-y-0.5 group-hover/metric:text-ember"
              />
            )}
          </span>
        </div>

        <Text fz={30} fw={600} lh={1.05} mt={8} className="tracking-[-0.03em]">
          <CountUp value={value} format={formatCount} />
        </Text>
        <Text size="xs" c="dimmed" mt={6} lineClamp={2}>
          {hint}
        </Text>
        {progress != null && (
          <span className="mt-auto pt-3" aria-hidden>
            <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
              <GrowBar share={progress} index={2} className="rounded-full bg-ember" />
            </span>
          </span>
        )}
        {trend !== undefined ? <TrendNote trend={trend} className="mt-auto pt-3 pb-1 box-content" /> : null}
      </div>
      {trend !== undefined ? <Sparkline points={trend?.points} tone={trend?.change?.tone ?? 'neutral'} /> : null}
    </Paper>
  )
}

/** Grey is mostly the company's delay, amber is to claim, red is late for real. */
const AGE_TONES: Record<LateDebtAge['key'], string> = {
  upTo30: 'bg-faint-2',
  from31To90: 'bg-amber-500 dark:bg-amber-400',
  over90: 'bg-red-500 dark:bg-red-400',
  undated: 'bg-line',
}

/** The late debt split by how long ago it was due: the total alone mixes what is owed with what was not registered yet. */
function LateDebt({ data, pulse }: { data: DashboardData; pulse?: DashboardPulse }) {
  const ages = data.lateDebtByAge ?? []
  const total = Number(data.kpis.lateDebt ?? 0)
  const installments = ages.reduce((sum, age) => sum + age.installments, 0)
  const trend = trendOf(pulse, total, day => Number(day.lateAmount), 'down')
  return (
    <MetricCard
      title="Deuda vencida"
      explain="Cuotas vencidas o rechazadas que la compañía todavía no registró como pagas, según la última actualización de la cartera."
      action={<ScreenLink screen="cobranzas-vencidas">Ver cuotas</ScreenLink>}
    >
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-[minmax(0,15rem)_1fr]">
        <div className="flex flex-col justify-center md:border-r md:border-line-2 md:pr-8">
          <Text fz={30} fw={600} lh={1.05} className="tracking-[-0.03em]">
            <CountUp value={total} format={value => formatCurrency(String(Math.round(value)))} />
          </Text>
          <Text size="xs" c="dimmed" mt={6}>
            en {formatCount(installments)} {plural(installments, 'cuota', 'cuotas')}
          </Text>
          <TrendNote trend={trend} className="mt-2" />
          <Sparkline points={trend?.points} tone={trend?.change?.tone ?? 'neutral'} className="mt-3" />
        </div>

        <div className="min-w-0">
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            {ages.map((age, i) =>
              Number(age.amount) > 0 ? (
                <GrowBar
                  key={age.key}
                  share={(Number(age.amount) / total) * 100}
                  index={i}
                  className={cn('min-w-1', AGE_TONES[age.key])}
                />
              ) : null,
            )}
          </div>
          <ul className="mt-2 divide-y divide-line-2">
            {ages.map(age => (
              <li key={age.key} className="flex items-start gap-2.5 py-2.5 text-[13px]">
                <span aria-hidden className={cn('mt-[5px] size-2 shrink-0 rounded-full', AGE_TONES[age.key])} />
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-ink">{DEBT_AGES[age.key].label}</span>
                  <span className="mt-0.5 block text-[12px] text-muted-foreground">{DEBT_AGES[age.key].explain}</span>
                </span>
                <span className="text-right">
                  <span className="block font-medium text-ink tabular-nums">{formatCurrency(age.amount)}</span>
                  <span className="mt-0.5 block text-[12px] text-muted-foreground tabular-nums">
                    {formatCount(age.installments)} {plural(age.installments, 'cuota', 'cuotas')} ·{' '}
                    {total > 0 ? Math.round((Number(age.amount) / total) * 100) : 0}%
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </MetricCard>
  )
}

const TODAY = {
  title: 'Hoy',
  hint: 'Cómo está la oficina ahora. Tocá un número para ver su lista.',
  help: 'metricas-resumen',
}
const CARDS = 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4'

/** On a phone each card is as tall as what it has; next to each other they are all the same. */
const CARD_HEIGHTS = ['h-[175px]', 'h-[124px]', 'h-[107px]', 'h-[175px]']

/** The same boxes, empty: what comes in lands on them instead of next to them. */
export function MetricsTodaySkeleton({ amounts, trends }: { amounts: boolean; trends: boolean }) {
  return (
    <MetricsSection {...TODAY}>
      <div className={CARDS}>
        {CARD_HEIGHTS.map((height, i) => (
          <Skeleton key={i} radius="md" className={cn(height, trends ? 'sm:h-[186px]' : 'sm:h-[126px]')} />
        ))}
      </div>
      {amounts ? <Skeleton radius="md" className="mt-3 h-[481px] sm:h-[433px] lg:h-[265px]" /> : null}
    </MetricsSection>
  )
}

/**
 * Where the office stands now, each number a way into its list. `amounts: false` (the Owner): counts only. `trends`:
 * the numbers have a history (`pulse`), which comes after them.
 */
export function MetricsToday({
  data,
  pulse,
  amounts,
  trends = false,
}: {
  data: DashboardData
  pulse?: DashboardPulse
  amounts: boolean
  trends?: boolean
}) {
  const owes = (data.lateDebtByAge ?? []).some(age => age.installments > 0)
  return (
    <MetricsSection {...TODAY}>
      <div className={CARDS}>
        {buildHeadlines(data, { pulse, trends, isOwner: !amounts }).map(headline => (
          <HeadlineCard key={headline.key} headline={headline} />
        ))}
      </div>
      {amounts && owes ? (
        <div className="mt-3" data-help="metricas-detalle">
          <LateDebt data={data} pulse={pulse} />
        </div>
      ) : null}
    </MetricsSection>
  )
}
