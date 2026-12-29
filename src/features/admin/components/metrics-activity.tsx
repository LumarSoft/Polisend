'use client'

import { Paper, Skeleton, Text, Tooltip } from '@mantine/core'
import { Info } from 'lucide-react'
import type { DashboardPulse } from '@/types/api/dashboard'
import { activityFigures, type ActivityFigure } from '../lib/metrics-format'
import { ChangeChip, Reveal } from './metric-motion'

function FigureCell({ figure, index }: { figure: ActivityFigure; index: number }) {
  return (
    <Reveal index={index} className="flex h-full flex-col bg-card px-4 py-3.5">
      <div className="flex items-center gap-1.5">
        <Text size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em" lh={1.3}>
          {figure.label}
        </Text>
        <Tooltip label={figure.explain} multiline w={260} withArrow>
          <button
            type="button"
            aria-label={`Qué cuenta ${figure.label}`}
            className="rounded-full text-faint outline-none hover:text-ink focus-visible:text-ink"
          >
            <Info className="size-3.5" aria-hidden />
          </button>
        </Tooltip>
      </div>
      <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-1 pt-2.5">
        <Text ff="monospace" fz={24} fw={600} lh={1.1} className="tabular-nums tracking-[-0.02em]">
          {figure.value}
        </Text>
        {figure.change && <ChangeChip change={figure.change} against="contra los 30 días anteriores" />}
      </div>
      <Text size="xs" c="dimmed" mt={4} lineClamp={2}>
        {figure.hint}
      </Text>
    </Reveal>
  )
}

function Heading({ period }: { period?: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <Text fz={14} fw={600}>
        Últimos 30 días
      </Text>
      <Text size="xs" c="dimmed">
        {period ? `${period} · cada número contra los 30 días anteriores` : 'Cada número contra los 30 días anteriores'}
      </Text>
    </div>
  )
}

/**
 * What happened in the last 30 days against the 30 before: new business, renewals, requests and how much the bot
 * solves alone. Its own request, so today's numbers never wait for it; an API without it shows nothing here.
 */
export function MetricsActivity({
  pulse,
  isLoading,
  isError,
}: {
  pulse?: DashboardPulse
  isLoading: boolean
  isError: boolean
}) {
  if (isError) return null
  if (isLoading) {
    return (
      <section className="mt-6">
        <Heading />
        <Skeleton h={104} radius="md" />
      </section>
    )
  }
  if (!pulse) return null
  const { activity } = pulse
  return (
    <section data-help="metricas-actividad" className="mt-6">
      <Heading period={activity ? `Del ${activity.from} al ${activity.to}` : undefined} />
      {activity ? (
        <Paper withBorder radius="md" className="overflow-hidden">
          <div className="grid grid-cols-1 gap-px bg-line-2 sm:grid-cols-2 xl:grid-cols-4">
            {activityFigures(activity).map((figure, index) => (
              <FigureCell key={figure.key} figure={figure} index={index} />
            ))}
          </div>
        </Paper>
      ) : (
        <Paper withBorder radius="md" p="md">
          <Text size="sm" c="dimmed">
            La actividad del período está tardando en calcularse. Volvé a abrir Métricas en un minuto.
          </Text>
        </Paper>
      )}
    </section>
  )
}
