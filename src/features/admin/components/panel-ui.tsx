'use client'

import type { ComponentType, ReactNode } from 'react'
import { AlertTriangle, Inbox } from 'lucide-react'
import { Button, Group, Loader, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { cn } from '@/lib/utils'

/**
 * The building blocks of the panel's screens in the compact look (Mantine, «Compacta» palette): every screen opens
 * with a PageHeader, shows its numbers in a StatStrip and its loading, empty and error states with PanelState. See
 * dashboard-home.tsx and rejections-view.tsx.
 */

type IconComponent = ComponentType<{ className?: string }>

/** Mantine colors for a screen's accents; `violet` is the panel's accent (ember), see PanelMantineProvider. */
export type PanelColor = 'violet' | 'green' | 'red' | 'yellow' | 'blue' | 'gray' | 'orange' | 'teal'

const WIDTHS = { narrow: 'max-w-3xl', default: 'max-w-6xl', wide: 'max-w-[1400px]', full: 'max-w-none' } as const

/** The padding and width every screen sits in. */
export function PageContainer({
  width = 'default',
  className,
  children,
}: {
  width?: keyof typeof WIDTHS
  className?: string
  children: ReactNode
}) {
  return <div className={cn('mx-auto w-full px-4 py-6 sm:px-6 lg:px-8', WIDTHS[width], className)}>{children}</div>
}

/**
 * The top of a screen: a 22 px title with its icon, one dimmed line on what it is for, and its actions on the right.
 * `children` go under the description (an assistant button, a hint).
 */
export function PageHeader({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  icon?: IconComponent
  actions?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <Group component="header" justify="space-between" align="flex-start" gap="sm" mb="lg" className={className}>
      <div className="min-w-0">
        <Group gap={10} wrap="nowrap">
          {Icon && (
            <ThemeIcon variant="light" size={28} radius="sm">
              <Icon className="size-4" />
            </ThemeIcon>
          )}
          <Title order={1} fz={22} fw={600} lts="-0.02em">
            {title}
          </Title>
        </Group>
        {description && (
          <Text size="sm" c="dimmed" mt={6} maw={680}>
            {description}
          </Text>
        )}
        {children}
      </div>
      {actions && <Group gap="xs">{actions}</Group>}
    </Group>
  )
}

export interface Stat {
  key: string
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: IconComponent
  color?: PanelColor
  /** Shown at the right of the label on hover (an assistant button). */
  corner?: ReactNode
  /** Makes the cell a button (a stat that filters the list below). */
  onClick?: () => void
  active?: boolean
}

function StatCell({ stat }: { stat: Stat }) {
  const Icon = stat.icon
  const body = (
    <>
      <Group gap={8} wrap="nowrap">
        {Icon && (
          <ThemeIcon variant="light" color={stat.color ?? 'violet'} size={22} radius="sm">
            <Icon className="size-3.5" />
          </ThemeIcon>
        )}
        <Text size="xs" c="dimmed" tt="uppercase" fw={500} lts="0.06em" truncate>
          {stat.label}
        </Text>
        {stat.corner && (
          <span className="ml-auto opacity-0 transition-opacity group-hover/stat:opacity-100 focus-within:opacity-100">
            {stat.corner}
          </span>
        )}
      </Group>
      <Text ff="monospace" fz={24} fw={600} lh={1.1} mt={10} className="tabular-nums tracking-[-0.02em]">
        {stat.value}
      </Text>
      {stat.hint && (
        <Text size="xs" c="dimmed" mt={4} lineClamp={2}>
          {stat.hint}
        </Text>
      )}
    </>
  )
  const cell = 'group/stat relative block w-full px-4 py-3.5 text-left'
  if (!stat.onClick) return <div className={cell}>{body}</div>
  return (
    <button
      type="button"
      onClick={stat.onClick}
      aria-pressed={stat.active}
      className={cn(
        cell,
        'transition-colors outline-none hover:bg-accent/60 focus-visible:bg-accent',
        stat.active && 'bg-ember-soft hover:bg-ember-soft',
      )}
    >
      {body}
    </button>
  )
}

/**
 * A screen's numbers as one strip with 1 px dividers, instead of loose coloured cards. The cells wrap on narrow
 * screens and the last row stretches, so any count of numbers leaves no gap.
 */
export function StatStrip({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <Paper withBorder radius="md" className={cn('overflow-hidden', className)}>
      <div className="flex flex-wrap gap-px bg-line-2">
        {stats.map(stat => (
          <div key={stat.key} className="min-w-[150px] flex-1 basis-[150px] bg-card">
            <StatCell stat={stat} />
          </div>
        ))}
      </div>
    </Paper>
  )
}

/**
 * Loading, empty and error in one look: a centred box with an icon, a title, a line and an action. `bare` drops the
 * border (inside a card that already has one).
 */
export function PanelState({
  kind,
  title,
  hint,
  icon: Icon,
  action,
  onRetry,
  bare = false,
  className,
}: {
  kind: 'loading' | 'empty' | 'error'
  title?: ReactNode
  hint?: ReactNode
  icon?: IconComponent
  action?: ReactNode
  /** The error's «Reintentar». */
  onRetry?: () => void
  bare?: boolean
  className?: string
}) {
  if (kind === 'loading') {
    return (
      <Group justify="center" gap="xs" p="xl" className={className}>
        <Loader size="xs" />
        <Text size="sm" c="dimmed">
          {title ?? 'Cargando…'}
        </Text>
      </Group>
    )
  }
  const DefaultIcon = kind === 'error' ? AlertTriangle : Inbox
  const ShownIcon = Icon ?? DefaultIcon
  const content = (
    <Stack align="center" gap="xs" ta="center" role={kind === 'error' ? 'alert' : undefined}>
      <ThemeIcon variant="light" color={kind === 'error' ? 'red' : 'gray'} size={36} radius="xl">
        <ShownIcon className="size-4.5" />
      </ThemeIcon>
      {title && (
        <Text fw={600} size="sm">
          {title}
        </Text>
      )}
      {hint && (
        <Text size="sm" c="dimmed" maw={420}>
          {hint}
        </Text>
      )}
      {(action || onRetry) && (
        <div className="mt-1">
          {action ?? (
            <Button variant="light" size="xs" onClick={onRetry}>
              Reintentar
            </Button>
          )}
        </div>
      )}
    </Stack>
  )
  if (bare) return <div className={cn('px-4 py-10', className)}>{content}</div>
  return (
    <Paper withBorder radius="md" py={44} px="md" className={cn(kind === 'empty' && 'border-dashed', className)}>
      {content}
    </Paper>
  )
}
