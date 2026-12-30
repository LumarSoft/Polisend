'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, Info } from 'lucide-react'
import { Paper, Text, Tooltip } from '@mantine/core'
import { cn } from '@/lib/utils'
import { screenHref } from '../lib/panel-screens'

/** One of the parts of Métricas (hoy, últimos 30 días, lo que viene, mes a mes): its name and what it answers. */
export function MetricsSection({
  title,
  hint,
  help,
  aside,
  children,
}: {
  title: string
  hint: string
  /** `data-help` anchor: the guides and the assistant's links land on it. */
  help: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section data-help={help} aria-label={title} className="mt-9 first:mt-0">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <Text component="h2" fz={16} fw={600} lts="-0.01em">
            {title}
          </Text>
          <Text size="xs" c="dimmed" mt={2}>
            {hint}
          </Text>
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** What a number counts, for whoever asks. */
export function Explain({ of, children }: { of: string; children: string }) {
  return (
    <Tooltip label={children} multiline w={270} withArrow events={{ hover: true, focus: true, touch: true }}>
      <button
        type="button"
        aria-label={`Qué cuenta ${of}: ${children}`}
        className="shrink-0 rounded-full text-faint outline-none hover:text-ink focus-visible:text-ink"
      >
        <Info className="size-3.5" aria-hidden />
      </button>
    </Tooltip>
  )
}

export function MetricCard({
  title,
  explain,
  action,
  className,
  children,
}: {
  title: string
  explain?: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Paper withBorder radius="md" p="md" className={cn('flex h-full flex-col', className)}>
      <div className="mb-3 flex items-center gap-1.5">
        <Text component="h3" fz={13.5} fw={600}>
          {title}
        </Text>
        {explain ? <Explain of={title}>{explain}</Explain> : null}
        {action ? <span className="ml-auto pl-2">{action}</span> : null}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </Paper>
  )
}

export function ScreenLink({ screen, children }: { screen: string; children: ReactNode }) {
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

export function EmptyMetric({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[96px] flex-1 items-center justify-center text-center text-[13px] text-muted-foreground">
      {children}
    </div>
  )
}
