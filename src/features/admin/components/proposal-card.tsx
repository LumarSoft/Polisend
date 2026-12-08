import { MessageSquareReply } from 'lucide-react'
import { Badge, Group, Paper, Text } from '@mantine/core'
import { PROPOSAL_STATUS_LABEL, type Proposal, type ProposalStatus } from '@/types/api/improvements'
import type { PanelColor } from './panel-ui'

const STATUS_COLOR: Record<ProposalStatus, PanelColor> = {
  NEW: 'violet',
  REVIEWING: 'yellow',
  PLANNED: 'blue',
  DONE: 'green',
  DISCARDED: 'gray',
}

const DATE_FORMAT = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  return (
    <Badge variant="light" color={STATUS_COLOR[status]} size="sm" radius="sm">
      {PROPOSAL_STATUS_LABEL[status]}
    </Badge>
  )
}

interface ProposalCardProps {
  proposal: Omit<Proposal, 'mine'> & { mine?: boolean }
  /** Extra context next to the author (the organization, for the owner). */
  meta?: React.ReactNode
  /** Owner controls, rendered at the bottom of the card. */
  children?: React.ReactNode
}

export function ProposalCard({ proposal, meta, children }: ProposalCardProps) {
  return (
    <Paper component="article" withBorder radius="md" p="md" className="flex flex-col gap-3">
      <Group gap={8} className="text-[12px] text-muted-foreground">
        <ProposalStatusBadge status={proposal.status} />
        <span>
          {proposal.mine ? 'Tu propuesta' : (proposal.author?.email ?? 'Usuario eliminado')} ·{' '}
          <span className="font-mono tabular-nums">{DATE_FORMAT.format(new Date(proposal.createdAt))}</span>
        </span>
        {meta}
      </Group>
      <div>
        <Text component="h3" fz={15} fw={600}>
          {proposal.title}
        </Text>
        <Text size="sm" c="dimmed" mt={4} className="leading-relaxed whitespace-pre-line">
          {proposal.description}
        </Text>
      </div>
      {proposal.response && (
        <Paper withBorder radius="md" p="sm" bg="var(--mantine-primary-color-light)" className="border-ember/30">
          <Text fz={11} fw={600} tt="uppercase" lts="0.06em" c="violet" className="flex items-center gap-1.5">
            <MessageSquareReply className="size-3.5" /> Respuesta de Lumar
          </Text>
          <Text size="sm" mt={4} className="leading-relaxed whitespace-pre-line">
            {proposal.response}
          </Text>
        </Paper>
      )}
      {children}
    </Paper>
  )
}
