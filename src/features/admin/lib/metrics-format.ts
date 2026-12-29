import type { DashboardPulse, LateDebtAge, PulseDay } from '@/types/api/dashboard'

export type ChangeTone = 'good' | 'bad' | 'neutral'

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

/** Under this many, a share exaggerates: from 4 to 19 is «+15», not «+375%». */
const FEW = 20

/** How a number changed against an earlier one: the arrow, its words and whether it is good news. */
export function describeMetricChange(
  current: number | null | undefined,
  previous: number | null | undefined,
  { better = 'up', unit = 'percent' }: ChangeOptions = {},
): MetricChange | null {
  if (current == null || previous == null) return null
  const diff = current - previous
  const share =
    previous === 0 || Math.max(Math.abs(previous), Math.abs(current)) < FEW ? null : (diff / Math.abs(previous)) * 100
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

/** `one` for a single thing, `many` otherwise. */
export const plural = (value: number, one: string, many: string): string => (value === 1 ? one : many)

/** A part of a whole in percent, for a bar. What is there never rounds down to an invisible sliver. */
export function shareOf(value: number, total: number): number {
  if (total <= 0 || value <= 0) return 0
  return Math.min(100, Math.max(1.5, (value / total) * 100))
}

export interface DebtAgeText {
  label: string
  explain: string
}

/** How each part of the late debt reads: what it usually is and what to do about it. */
export const DEBT_AGES: Record<LateDebtAge['key'], DebtAgeText> = {
  upTo30: {
    label: 'Hasta 30 días',
    explain: 'Muchas ya están pagas: la compañía tarda en registrar el cobro.',
  },
  from31To90: { label: 'De 31 a 90 días', explain: 'Ya es menos probable que sea demora: conviene reclamarlas.' },
  over90: { label: 'Más de 90 días', explain: 'Las más difíciles de cobrar: revisalas una por una.' },
  undated: { label: 'Sin fecha', explain: 'La compañía no informó cuándo vencían.' },
}
