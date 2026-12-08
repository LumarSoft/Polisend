import { Bot, Calculator, LayoutDashboard, MessageSquare, UserRound, type LucideIcon } from 'lucide-react'
import { Badge, Group, Paper, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import { IMPROVEMENT_AREA_LABEL, type Improvement, type ImprovementArea } from '@/types/api/improvements'

export const AREA_ICON: Record<ImprovementArea, LucideIcon> = {
  BOT: Bot,
  BANDEJA: MessageSquare,
  COTIZADOR: Calculator,
  PANEL: LayoutDashboard,
  PORTAL: UserRound,
}

const DATE_FORMAT = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** The date the card shows: the day of the change, else the day it was published. */
export function improvementDate(improvement: Pick<Improvement, 'releasedOn' | 'publishedAt'>): string | null {
  const iso = improvement.releasedOn ?? improvement.publishedAt
  return iso ? DATE_FORMAT.format(new Date(iso)) : null
}

type ExampleLine = { kind: 'customer' | 'business'; speaker: string; text: string } | { kind: 'note'; text: string }

// Whoever isn't the customer speaks for the business (NICO, Oficina, Mili…).
const CUSTOMER = /^cliente$/i

/** "Cliente: hola" → a bubble; "(el bot no responde)" or a line without a speaker → a note. */
function parseExample(example: string): ExampleLine[] {
  return example
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const match = /^([^:()]{1,24}):\s*(.+)$/.exec(line)
      if (!match) return { kind: 'note', text: line.replace(/^\((.*)\)$/, '$1') }
      const speaker = match[1].trim()
      return { kind: CUSTOMER.test(speaker) ? 'customer' : 'business', speaker, text: match[2] }
    })
}

/** The small uppercase label of a block inside the card (Antes, Ahora, Ejemplo). */
function BlockLabel({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <Text fz={11} fw={600} tt="uppercase" lts="0.06em" c={accent ? 'violet' : 'dimmed'}>
      {children}
    </Text>
  )
}

function ExampleChat({ example }: { example: string }) {
  return (
    <Paper withBorder radius="md" p="sm" className="flex flex-col gap-2 bg-secondary/40">
      <BlockLabel>Ejemplo</BlockLabel>
      {parseExample(example).map((line, i) =>
        line.kind === 'note' ? (
          <Text key={i} size="xs" c="dimmed" ta="center" fs="italic">
            {line.text}
          </Text>
        ) : (
          <div
            key={i}
            className={cn(
              'max-w-[85%] rounded-lg px-3 py-2 text-[13px] leading-snug whitespace-pre-line',
              line.kind === 'customer'
                ? 'self-start rounded-bl-sm border border-line-2 bg-card text-ink'
                : 'self-end rounded-br-sm bg-ember-soft text-ink',
            )}
          >
            <span
              className={cn(
                'mb-0.5 block text-[11px] font-semibold',
                line.kind === 'customer' ? 'text-muted-foreground' : 'text-ember-2',
              )}
            >
              {line.speaker}
            </span>
            {line.text}
          </div>
        ),
      )}
    </Paper>
  )
}

interface ImprovementCardProps {
  improvement: Improvement
  isNew?: boolean
  /** Owner-only context shown above the title (draft state, target organization). */
  meta?: React.ReactNode
  /** Owner-only actions, rendered at the bottom of the card. */
  actions?: React.ReactNode
}

export function ImprovementCard({ improvement, isNew, meta, actions }: ImprovementCardProps) {
  const Icon = AREA_ICON[improvement.area]
  const date = improvementDate(improvement)
  const hasBefore = !!improvement.beforeText
  const hasAfter = !!improvement.afterText

  return (
    <Paper
      component="article"
      withBorder
      radius="md"
      p="md"
      className={cn('flex flex-col gap-3', isNew && 'border-ember/60')}
    >
      <Group gap={8} className="text-[12px]">
        <Badge variant="light" color="gray" size="sm" radius="sm" tt="none" leftSection={<Icon className="size-3.5" />}>
          {IMPROVEMENT_AREA_LABEL[improvement.area]}
        </Badge>
        {date && (
          <Text size="xs" c="dimmed" className="font-mono tabular-nums">
            {date}
          </Text>
        )}
        {isNew && (
          <Badge variant="light" color="violet" size="sm" radius="sm">
            Nueva
          </Badge>
        )}
        {meta}
      </Group>

      <div>
        <Text component="h2" fz={15} fw={600}>
          {improvement.title}
        </Text>
        <Text size="sm" c="dimmed" mt={4} className="leading-relaxed">
          {improvement.summary}
        </Text>
      </div>

      {(hasBefore || hasAfter) && (
        <div className={cn('grid gap-3', hasBefore && hasAfter && 'md:grid-cols-2')}>
          {hasBefore && (
            <Paper withBorder radius="md" p="sm">
              <BlockLabel>Antes</BlockLabel>
              <Text size="sm" c="dimmed" mt={4} className="leading-relaxed whitespace-pre-line">
                {improvement.beforeText}
              </Text>
            </Paper>
          )}
          {hasAfter && (
            <Paper withBorder radius="md" p="sm" bg="var(--mantine-primary-color-light)" className="border-ember/30">
              <BlockLabel accent>Ahora</BlockLabel>
              <Text size="sm" mt={4} className="leading-relaxed whitespace-pre-line">
                {improvement.afterText}
              </Text>
            </Paper>
          )}
        </div>
      )}

      {improvement.example && <ExampleChat example={improvement.example} />}

      {actions && (
        <Group gap="xs" pt="sm" className="border-t border-line-2">
          {actions}
        </Group>
      )}
    </Paper>
  )
}
