'use client'

import type { ReactNode } from 'react'
import { Coins } from 'lucide-react'
import { Paper, Text, TextInput } from '@mantine/core'
import { cn } from '@/lib/utils'
import { TOKENS_HINT } from '../lib/tokens'

export const int = (n: number) => n.toLocaleString('es-AR')
export const usd = (n: number) =>
  `USD ${n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`

const ARGENTINA_MONTH = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Buenos_Aires',
  year: 'numeric',
  month: '2-digit',
})

/**
 * The running month, "YYYY-MM", in Argentina: the API's `currentPeriod()`, whatever the browser's clock and time zone
 * (a browser elsewhere would otherwise ask for a month the API has not started, or call a finished one running).
 */
export const thisMonth = (now = new Date()) => {
  const parts = ARGENTINA_MONTH.formatToParts(now)
  const part = (type: 'year' | 'month') => parts.find(p => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}`
}

/** The class of a table header cell in the shadcn tables that still use it (Funciones por plan, Plantillas). */
export const HEAD = 'text-[11px] uppercase tracking-[0.12em] text-faint'

/** The header row of a Mantine table in Facturación (the compact look, as in Rechazos). */
export const HEAD_ROW = 'text-[11px] tracking-wide whitespace-nowrap text-muted-foreground uppercase [&>th]:font-medium'

/** Amounts, counts and tokens in a table cell. */
export const NUM = 'font-mono whitespace-nowrap tabular-nums'

/** A titled block of a Developer's tab (Costos reales, Proyección). */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <Text component="h2" fz={14} fw={600} mb="xs">
        {title}
      </Text>
      {children}
    </section>
  )
}

export function MonthPicker({
  value,
  onChange,
  id = 'billing-period',
}: {
  value: string
  onChange: (period: string) => void
  id?: string
}) {
  return (
    <TextInput
      id={id}
      label="Mes"
      type="month"
      size="sm"
      w={192}
      value={value}
      max={thisMonth()}
      classNames={{ input: 'font-mono tabular-nums' }}
      onChange={event => {
        if (event.currentTarget.value) onChange(event.currentTarget.value)
      }}
    />
  )
}

export function Kpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint: string
  tone?: 'good' | 'bad'
}) {
  return (
    <Paper withBorder radius="md" px="md" py={14}>
      <Text size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em">
        {label}
      </Text>
      <Text
        ff="monospace"
        fz={24}
        fw={600}
        lh={1.1}
        mt={10}
        c={tone === 'good' ? 'green' : tone === 'bad' ? 'red' : undefined}
        className="tabular-nums tracking-[-0.02em]"
      >
        {value}
      </Text>
      <Text size="xs" c="dimmed" mt={4}>
        {hint}
      </Text>
    </Paper>
  )
}

/** «1 mensaje = 1 token · un mensaje de campaña = 2 tokens», next to every consumption view. */
export function TokensHint({ className = '' }: { className?: string }) {
  return (
    <Text component="p" size="xs" c="dimmed" className={cn('flex items-center gap-1.5', className)}>
      <Coins className="size-3.5 shrink-0 text-ember-2" />
      {TOKENS_HINT}
    </Text>
  )
}
