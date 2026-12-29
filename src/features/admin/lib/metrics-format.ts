import type { DashboardData, DashboardPulse, PulseDay, PulseFigure } from '@/types/api/dashboard'
import type { ChangeTone } from './balance-format'

const count = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })
export const formatCount = (value: number): string => count.format(value)
export const formatPercent = (value: number): string => `${decimal.format(value)}%`
/** "$ 1,2 M": an amount where there is no room for every digit. */
export function formatCompactMoney(value: number): string {
  if (value >= 1_000_000) return `$ ${decimal.format(value / 1_000_000)} M`
  if (value >= 1_000) return `$ ${count.format(value / 1_000)} mil`
  return `$ ${count.format(value)}`
}

export interface MetricChange {
  direction: 'up' | 'down' | 'same'
  text: string
  tone: ChangeTone
}

interface ChangeOptions {
  /** Which way is good news: more policies is, more debt is not. */
  better?: 'up' | 'down' | 'neutral'
  /** `points`: the difference between two percentages, in percentage points. */
  unit?: 'percent' | 'points'
}

/** How a number changed against an earlier one: the arrow, its words and whether it is good news. */
export function describeMetricChange(
  current: number | null | undefined,
  previous: number | null | undefined,
  { better = 'up', unit = 'percent' }: ChangeOptions = {},
): MetricChange | null {
  if (current == null || previous == null) return null
  const diff = current - previous
  const share = previous === 0 ? null : (diff / Math.abs(previous)) * 100
  const amount = unit === 'points' ? diff : (share ?? diff)
  // What rounds to no change reads as no change.
  if (Math.abs(amount) < 0.05) return { direction: 'same', text: 'sin cambios', tone: 'neutral' }
  const direction = diff > 0 ? 'up' : 'down'
  const sign = diff > 0 ? '+' : '−'
  const size = decimal.format(Math.abs(amount))
  const text = unit === 'points' ? `${sign}${size} pts` : share == null ? `${sign}${size}` : `${sign}${size}%`
  const tone: ChangeTone = better === 'neutral' ? 'neutral' : better === direction ? 'good' : 'bad'
  return { direction, text, tone }
}

/** "2026-11-28" → "28/11". */
export function shortDay(day: string): string {
  const [, month, date] = day.split('-')
  return `${date}/${month}`
}

export interface MetricTrend {
  /** The pictured closes, oldest first, and today's number last. */
  points: number[]
  change: MetricChange | null
  /** "desde el 28/11": what the change is measured against. */
  since: string
}

/**
 * A number of today next to its nightly pictures. Null with no picture to compare with (an organization's first days,
 * an older API).
 */
export function trendOf(
  pulse: DashboardPulse | undefined,
  current: number,
  read: (day: PulseDay) => number,
  better: 'up' | 'down',
): MetricTrend | null {
  const days = pulse?.trend ?? []
  if (days.length === 0) return null
  const history = days.map(read)
  return {
    points: [...history, current],
    change: describeMetricChange(current, history[0], { better }),
    since: `desde el ${shortDay(days[0].day)}`,
  }
}

/** The share of the period's chats nobody asked a person in, in percent; null without chats. */
export function botRate(conversations: number | null, handoffs: number | null): number | null {
  if (conversations == null || handoffs == null || conversations === 0) return null
  return Math.round((Math.max(0, conversations - handoffs) / conversations) * 1000) / 10
}

export interface ActivityFigure {
  key: string
  label: string
  value: string
  hint: string
  change: MetricChange | null
  /** What the number counts, for whoever hovers it. */
  explain: string
}

const text = (value: number | null, format: (value: number) => string = formatCount) =>
  value == null ? '—' : format(value)

/** The period's four numbers as the screen says them. */
export function activityFigures(activity: NonNullable<DashboardPulse['activity']>): ActivityFigure[] {
  const { newPolicies, endedPolicies, renewedPolicies, renewalRate, requests, closedRequests, closeRate } = activity
  const { conversations, handoffs } = activity
  const bot: PulseFigure = {
    current: botRate(conversations.current, handoffs.current),
    previous: botRate(conversations.previous, handoffs.previous),
  }
  return [
    {
      key: 'nuevas',
      label: 'Pólizas nuevas',
      value: text(newPolicies.current),
      hint: 'Negocio nuevo, sin contar renovaciones',
      change: describeMetricChange(newPolicies.current, newPolicies.previous),
      explain: 'Pólizas que empezaron en el período y no continúan otra anterior.',
    },
    {
      key: 'renovacion',
      label: 'Renovación',
      value: text(renewalRate.current, formatPercent),
      hint:
        endedPolicies.current == null || renewedPolicies.current == null
          ? 'Sin dato del período'
          : endedPolicies.current === 0
            ? 'No terminó ninguna póliza'
            : `${formatCount(renewedPolicies.current)} de ${formatCount(endedPolicies.current)} que terminaron`,
      change: describeMetricChange(renewalRate.current, renewalRate.previous, { unit: 'points' }),
      explain:
        'De las pólizas que terminaron en el período, cuántas siguen en otra. Una renovación puede tardar unos días en llegar de la compañía: las de los últimos días pueden figurar todavía como no renovadas.',
    },
    {
      key: 'solicitudes',
      label: 'Solicitudes',
      value: text(requests.current),
      hint:
        closeRate.current == null || closedRequests.current == null
          ? 'Sin solicitudes en el período'
          : `${formatCount(closedRequests.current)} cerradas (${formatPercent(closeRate.current)})`,
      change: describeMetricChange(requests.current, requests.previous),
      explain: 'Pedidos de cobertura y de contacto que entraron en el período, por WhatsApp o por la web.',
    },
    {
      key: 'bot',
      label: 'Resuelto por el bot',
      value: text(bot.current, formatPercent),
      hint:
        conversations.current == null || handoffs.current == null
          ? 'Sin dato del período'
          : conversations.current === 0
            ? 'Sin chats nuevos en el período'
            : `${formatCount(handoffs.current)} pedidos de una persona en ${formatCount(conversations.current)} chats`,
      change: describeMetricChange(bot.current, bot.previous, { unit: 'points' }),
      explain: 'Chats de WhatsApp nuevos del período en los que nadie pidió hablar con una persona.',
    },
  ]
}

export type SegmentTone = 'good' | 'warn' | 'bad' | 'info' | 'accent' | 'muted'

export interface Segment {
  name: string
  value: number
  tone: SegmentTone
}

export interface BreakdownCard {
  key: string
  title: string
  subtitle: string
  unit: string
  segments: Segment[]
  empty: string
  /** What is left out of the bar, said below it. */
  footnote?: string
  /** A `SCREENS` id: where the list behind the numbers is. */
  screen: string
  link: string
}

/** What is open today, by state. Only what still needs work is in each bar: what is closed for good is a footnote. */
export function breakdownCards(data: DashboardData): BreakdownCard[] {
  const { portfolio, requestsByStatus, collections, claimsByStatus } = data
  return [
    {
      key: 'cartera',
      title: 'Pólizas vigentes',
      subtitle: 'Cuántas vencen en los próximos 30 días',
      unit: 'vigentes',
      segments: [
        { name: 'Vencen en 30 días', value: portfolio.expiringSoon, tone: 'warn' },
        { name: 'Con más plazo', value: Math.max(0, portfolio.inForce - portfolio.expiringSoon), tone: 'good' },
      ],
      empty: 'Todavía no hay pólizas vigentes.',
      screen: 'asegurados',
      link: 'Ver asegurados',
    },
    {
      key: 'solicitudes',
      title: 'Solicitudes abiertas',
      subtitle: 'Lo que todavía no se cerró',
      unit: 'abiertas',
      segments: [
        { name: 'Nuevas, sin contactar', value: requestsByStatus.new, tone: 'accent' },
        { name: 'Contactadas', value: requestsByStatus.contacted, tone: 'info' },
      ],
      empty: 'No hay solicitudes abiertas.',
      footnote: `${formatCount(requestsByStatus.closed)} cerradas en total`,
      screen: 'solicitudes',
      link: 'Ver solicitudes',
    },
    {
      key: 'cuotas',
      title: 'Cuotas impagas',
      subtitle: 'Por estado, en cantidad de cuotas',
      unit: 'cuotas',
      segments: [
        { name: 'Vencidas', value: collections.overdue, tone: 'bad' },
        { name: 'Rechazadas', value: collections.rejected, tone: 'warn' },
        { name: 'A vencer', value: collections.pending, tone: 'muted' },
      ],
      empty: 'No hay cuotas impagas.',
      screen: 'cobranzas-vencidas',
      link: 'Ver cobranzas',
    },
    {
      key: 'siniestros',
      title: 'Siniestros abiertos',
      subtitle: 'Los que todavía no se resolvieron',
      unit: 'abiertos',
      segments: [
        { name: 'Pendientes', value: claimsByStatus.pending, tone: 'warn' },
        { name: 'En proceso', value: claimsByStatus.inProgress, tone: 'info' },
      ],
      empty: 'No hay siniestros abiertos.',
      footnote: `${formatCount(claimsByStatus.resolved)} resueltos en total`,
      screen: 'siniestros',
      link: 'Ver siniestros',
    },
  ]
}
