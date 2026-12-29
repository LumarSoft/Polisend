'use client'

import Link from 'next/link'
import { ArrowUpRight, Bot, FileText, ShieldAlert, ShieldCheck, Wallet, type LucideIcon } from 'lucide-react'
import { Paper, Text, ThemeIcon } from '@mantine/core'
import type { DashboardData, DashboardPulse } from '@/types/api/dashboard'
import { formatCurrency } from '../lib/asegurados-ui'
import { formatCount, trendOf, type MetricTrend } from '../lib/metrics-format'
import { screenHref } from '../lib/panel-screens'
import { AskAssistantButton } from './assistant-launcher'
import { ChangeChip, CountUp, Reveal, Sparkline } from './metric-motion'
import type { PanelColor } from './panel-ui'

interface Headline {
  key: string
  label: string
  /** Null: no number to show («—»). */
  value: number | null
  format: (value: number) => string
  hint: string
  icon: LucideIcon
  color: PanelColor
  trend?: MetricTrend | null
  /** A `SCREENS` id: where the list behind the number is. */
  screen?: string
  /** What the assistant is asked from the card's corner. */
  ask?: string
}

const money = (value: number) => formatCurrency(String(value))

/**
 * The four numbers the office looks at first, each against its last 30 days. No amount for a role that sees counts
 * only (`amounts: false`): the bot takes the debt's place.
 */
function buildHeadlines(data: DashboardData, pulse: DashboardPulse | undefined, amounts: boolean): Headline[] {
  const { kpis, portfolio, bot } = data
  const policies: Headline = {
    key: 'polizas',
    label: 'Pólizas vigentes',
    value: portfolio.inForce,
    format: formatCount,
    hint: `${formatCount(kpis.insuredClients)} asegurados activos`,
    icon: ShieldCheck,
    color: 'violet',
    trend: trendOf(pulse, portfolio.inForce, day => day.policiesInForce, 'up'),
    screen: 'asegurados',
    ask: '¿Cómo viene la cartera: pólizas vigentes, negocio nuevo y renovación del mes?',
  }
  const requests: Headline = {
    key: 'solicitudes',
    label: 'Solicitudes sin contactar',
    value: kpis.newRequests,
    format: formatCount,
    hint: kpis.newRequests === 0 ? 'Ninguna espera respuesta' : 'Esperan el primer contacto',
    icon: FileText,
    color: 'green',
    screen: 'solicitudes',
    ask: '¿Qué solicitudes nuevas hay y cuáles conviene atender primero?',
  }
  const claims: Headline = {
    key: 'siniestros',
    label: 'Siniestros abiertos',
    value: kpis.openClaims,
    format: formatCount,
    hint: 'Pendientes o en proceso',
    icon: ShieldAlert,
    color: 'yellow',
    trend: trendOf(pulse, kpis.openClaims, day => day.claimsOpen, 'down'),
    screen: 'siniestros',
    ask: '¿Qué siniestros abiertos necesitan atención y qué falta en cada uno?',
  }
  if (!amounts) {
    const botUse: Headline = {
      key: 'bot',
      label: 'Uso del bot',
      value: bot?.rate ?? null,
      format: value => `${Math.round(value)}%`,
      hint:
        !bot || bot.conversations === 0
          ? 'Sin conversaciones este mes'
          : `${bot.handledByBot} de ${bot.conversations} chats del mes sin pedir una persona`,
      icon: Bot,
      color: 'teal',
    }
    return [policies, requests, botUse, claims]
  }
  // An API from before the late debt: the whole debt, as the screen showed it.
  const late = kpis.lateDebt != null
  const debtValue = Number(late ? kpis.lateDebt : kpis.totalDebt)
  const debt: Headline = {
    key: 'deuda',
    label: late ? 'Deuda vencida' : 'Deuda por cobrar',
    value: debtValue,
    format: money,
    hint: late
      ? `${formatCount(kpis.overdueInstallments)} cuotas vencidas · ${formatCurrency(kpis.totalDebt)} por cobrar en total`
      : `${formatCount(kpis.overdueInstallments)} cuotas vencidas`,
    icon: Wallet,
    color: 'red',
    trend: late ? trendOf(pulse, debtValue, day => Number(day.lateAmount), 'down') : null,
    screen: 'cobranzas-vencidas',
    ask: 'Explicame la deuda por cobrar: cuánto está vencido, de qué productores y con cuánto atraso.',
  }
  return [policies, requests, debt, claims]
}

function HeadlineCard({ headline, index }: { headline: Headline; index: number }) {
  const { label, value, format, hint, icon: Icon, color, trend, screen, ask } = headline
  return (
    <Reveal index={index} className="h-full">
      <Paper
        withBorder
        radius="md"
        className="group/metric relative flex h-full flex-col overflow-hidden transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:border-ember-ring hover:shadow-md focus-within:border-ember-ring"
      >
        <div className="flex flex-1 flex-col px-4 pt-3.5 pb-3">
          <div className="flex items-center gap-2">
            <ThemeIcon variant="light" color={color} size={24} radius="sm">
              <Icon className="size-3.5" />
            </ThemeIcon>
            <Text size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em" lh={1.3} lineClamp={2}>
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
              {ask && (
                <span className="opacity-0 transition-opacity group-hover/metric:opacity-100 focus-within:opacity-100 touch:hidden">
                  <AskAssistantButton
                    question={ask}
                    label={`Preguntarle al asistente por ${label.toLowerCase()}`}
                    variant="icon"
                  />
                </span>
              )}
              {screen && (
                <ArrowUpRight
                  aria-hidden
                  className="pointer-events-none size-4 text-faint transition-[color,translate] duration-200 group-hover/metric:translate-x-0.5 group-hover/metric:-translate-y-0.5 group-hover/metric:text-ember"
                />
              )}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <Text ff="monospace" fz={28} fw={600} lh={1.05} className="tabular-nums tracking-[-0.02em]">
              {value == null ? '—' : <CountUp value={value} format={format} />}
            </Text>
            {trend?.change && (
              <span className="inline-flex items-center gap-1.5">
                <ChangeChip change={trend.change} against={trend.since} />
                <span className="text-[11px] text-faint">{trend.since}</span>
              </span>
            )}
          </div>
          <Text size="xs" c="dimmed" mt={6} lineClamp={2}>
            {hint}
          </Text>
        </div>
        {trend ? (
          <Sparkline points={trend.points} tone={trend.change?.tone ?? 'neutral'} className="mt-auto" />
        ) : (
          <div className="h-9" />
        )}
      </Paper>
    </Reveal>
  )
}

/** Today's numbers, each a way into its list: how much, how it moved in 30 days and where to act on it. */
export function MetricsHeadline({
  data,
  pulse,
  amounts,
}: {
  data: DashboardData
  pulse?: DashboardPulse
  amounts: boolean
}) {
  return (
    <div data-help="metricas-resumen" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {buildHeadlines(data, pulse, amounts).map((headline, index) => (
        <HeadlineCard key={headline.key} headline={headline} index={index} />
      ))}
    </div>
  )
}
