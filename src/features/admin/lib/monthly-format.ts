import type { MonthlyPoint } from '@/types/api/dashboard'
import { formatCurrency } from './asegurados-ui'
import {
  describeMetricChange,
  formatCompactMoney,
  formatCount,
  formatPercent,
  type MetricChange,
} from './metrics-format'

export const MONTHLY_KEYS = [
  'newPolicies',
  'renewalRate',
  'claims',
  'quotes',
  'handoffs',
  'policiesInForce',
  'lateDebt',
] as const
export type MonthlyKey = (typeof MONTHLY_KEYS)[number]

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

const monthIndex = (month: string) => Number(month.slice(5)) - 1
/** "2026-10" → "octubre". */
export const monthName = (month: string): string => MONTHS[monthIndex(month)] ?? month
/** "2026-10" → "Oct". */
export const shortMonth = (month: string): string => SHORT[monthIndex(month)] ?? month
/** "2026-10" → "octubre de 2026". */
export const longMonth = (month: string): string => `${monthName(month)} de ${month.slice(0, 4)}`

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export interface MonthlyMetric {
  key: MonthlyKey
  label: string
  explain: string
  /** Which way is good news. */
  better: 'up' | 'down' | 'neutral'
  /** The picture of the last night of the month, not what happened along it. */
  close?: boolean
  /** Counted since the first one there was, which may have been halfway through its month. */
  sinceFirst?: boolean
  format: (value: number) => string
  /** For the top of a bar, where there is little room. */
  short: (value: number) => string
  /** What the number says, to go after the month: "entraron 312 pólizas nuevas". */
  say: (value: number, point: MonthlyPoint) => string
}

const counted = (value: number, none: string, one: string, many: (count: string) => string) =>
  value === 0 ? none : value === 1 ? one : many(formatCount(value))

export const MONTHLY_METRICS: MonthlyMetric[] = [
  {
    key: 'newPolicies',
    label: 'Pólizas nuevas',
    explain: 'Pólizas que empezaron en el mes y no continúan una anterior: las renovaciones no cuentan.',
    better: 'up',
    format: formatCount,
    short: formatCount,
    say: value =>
      counted(value, 'no entró ninguna póliza nueva', 'entró 1 póliza nueva', n => `entraron ${n} pólizas nuevas`),
  },
  {
    key: 'renewalRate',
    label: 'Renovación',
    explain: 'De las pólizas que terminaron en el mes, cuántas siguen en otra póliza.',
    better: 'up',
    format: formatPercent,
    short: value => `${Math.round(value)}%`,
    say: (value, { renewedPolicies, endedPolicies }) =>
      renewedPolicies == null || endedPolicies == null
        ? `se renovó el ${formatPercent(value)} de las pólizas que terminaron`
        : `se renovaron ${formatCount(renewedPolicies)} de las ${formatCount(endedPolicies)} pólizas que terminaron (${formatPercent(value)})`,
  },
  {
    key: 'claims',
    label: 'Siniestros',
    explain: 'Denuncias que entraron en el mes por WhatsApp, el portal o el panel.',
    sinceFirst: true,
    better: 'neutral',
    format: formatCount,
    short: formatCount,
    say: value => counted(value, 'no entró ninguna denuncia', 'entró 1 denuncia', n => `entraron ${n} denuncias`),
  },
  {
    key: 'quotes',
    label: 'Cotizaciones',
    explain: 'Cotizaciones hechas en el mes por WhatsApp o por la web.',
    sinceFirst: true,
    better: 'up',
    format: formatCount,
    short: formatCount,
    say: value =>
      counted(value, 'no se hizo ninguna cotización', 'se hizo 1 cotización', n => `se hicieron ${n} cotizaciones`),
  },
  {
    key: 'handoffs',
    label: 'Pidieron una persona',
    explain:
      'Veces que un cliente pidió por WhatsApp hablar con alguien de la oficina. Un cliente puede pedirlo varias veces.',
    sinceFirst: true,
    better: 'neutral',
    format: formatCount,
    short: formatCount,
    say: value =>
      counted(
        value,
        'ningún cliente pidió hablar con una persona',
        'un cliente pidió 1 vez hablar con una persona',
        n => `los clientes pidieron ${n} veces hablar con una persona`,
      ),
  },
  {
    key: 'policiesInForce',
    label: 'Pólizas vigentes',
    explain:
      'Las que había al cierre del mes. Se registra cada noche: los meses anteriores a ese registro no se pueden saber.',
    better: 'up',
    close: true,
    format: formatCount,
    short: formatCount,
    say: value => `${formatCount(value)} pólizas vigentes`,
  },
  {
    key: 'lateDebt',
    label: 'Deuda vencida',
    explain:
      'La que había al cierre del mes. Se registra cada noche: los meses anteriores a ese registro no se pueden saber.',
    better: 'down',
    close: true,
    format: value => formatCurrency(String(value)),
    short: formatCompactMoney,
    say: value => `${formatCurrency(String(value))} de deuda vencida`,
  },
]

export function monthlyValue(point: MonthlyPoint, key: MonthlyKey): number | null {
  const value = point[key]
  return value == null ? null : Number(value)
}

/** The numbers worth a tab: at least one month has them. */
export function monthlyMetricsOf(months: MonthlyPoint[]): MonthlyMetric[] {
  return MONTHLY_METRICS.filter(metric => months.some(month => monthlyValue(month, metric.key) != null))
}

/** The most months the API sends: with fewer, the first one is where the records start. */
const FULL_RANGE = 12

/** The month a number started to be recorded in: it may be a part of a month, so nothing is compared with it. */
function isFirstRecorded(metric: MonthlyMetric, months: MonthlyPoint[], index: number): boolean {
  if (!metric.sinceFirst) return false
  const first = months.findIndex(month => monthlyValue(month, metric.key) != null)
  return first === index && (first > 0 || months.length < FULL_RANGE)
}

/** The value of the month before, when both can be compared. */
function valueBefore(metric: MonthlyMetric, months: MonthlyPoint[], index: number): number | null {
  const before = months[index - 1]
  return !before || isFirstRecorded(metric, months, index - 1) ? null : monthlyValue(before, metric.key)
}

/** Against the month before. None for the month in course: a part of a month next to a whole one says nothing. */
export function monthlyChange(metric: MonthlyMetric, months: MonthlyPoint[], index: number): MetricChange | null {
  if (months[index].running) return null
  return describeMetricChange(monthlyValue(months[index], metric.key), valueBefore(metric, months, index), {
    better: metric.better,
    unit: metric.key === 'renewalRate' ? 'points' : 'percent',
  })
}

/** How far one month is from the one before, in words: "22 menos que en septiembre". */
function comparison(metric: MonthlyMetric, value: number, before: number, month: string): string {
  const diff = value - before
  const where = metric.close ? `al cierre de ${monthName(month)}` : `en ${monthName(month)}`
  const size =
    metric.key === 'renewalRate'
      ? `${formatPercent(Math.abs(diff)).replace('%', '')} puntos`
      : metric.format(Math.abs(diff))
  return Math.abs(diff) < 0.05 ? `lo mismo que ${where}` : `${size} ${diff > 0 ? 'más' : 'menos'} que ${where}`
}

/** What a month says about one number, in a sentence anybody can repeat. */
export function monthlySentence(metric: MonthlyMetric, months: MonthlyPoint[], index: number): string {
  const point = months[index]
  const value = monthlyValue(point, metric.key)
  const name = monthName(point.month)
  if (value == null) {
    return point.running && metric.close
      ? `El cierre de ${name} se registra cuando termine el mes.`
      : point.running
        ? `En lo que va de ${name} todavía no hay dato.`
        : `De ${longMonth(point.month)} no quedó registrado este dato.`
  }
  const before = months[index - 1]
  const previous = valueBefore(metric, months, index)
  if (point.running) {
    const soFar = `En lo que va de ${name} ${metric.say(value, point)}.`
    return previous == null
      ? soFar
      : `${soFar} ${capital(monthName(before.month))} completo: ${metric.format(previous)}.`
  }
  const said = metric.close
    ? `${capital(name)} cerró con ${metric.say(value, point)}`
    : `En ${name} ${metric.say(value, point)}`
  if (isFirstRecorded(metric, months, index)) return `${said}. Es el primer mes registrado: puede estar incompleto.`
  return previous == null ? `${said}.` : `${said}, ${comparison(metric, value, previous, before.month)}.`
}

const csvCell = (value: string) => (/[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)

/**
 * The months as a spreadsheet, one row each. Semicolons, decimal commas and the byte order mark, so Excel in Spanish
 * opens it as numbers with the accents right. What was not recorded says "sin dato".
 */
export function monthlyCsvBlob(months: MonthlyPoint[], metrics: MonthlyMetric[]): Blob {
  const cell = (value: number | null) => (value == null ? 'sin dato' : String(value).replace('.', ','))
  const header = [
    'Mes',
    'En curso',
    ...metrics.map(metric => (metric.key === 'renewalRate' ? 'Renovación (%)' : metric.label)),
  ]
  const rows = months.map(month => [
    month.month,
    month.running ? 'sí' : 'no',
    ...metrics.map(metric => cell(monthlyValue(month, metric.key))),
  ])
  const text = [header, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n')
  return new Blob([String.fromCharCode(0xfeff), text], { type: 'text/csv;charset=utf-8' })
}
