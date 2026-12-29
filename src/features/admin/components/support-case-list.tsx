'use client'

import type { ReactNode } from 'react'
import { MessageSquarePlus } from 'lucide-react'
import { Badge, Button } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { SupportCaseStatus } from '@/types/api/support-cases'
import { listTime } from '../lib/inbox-format'
import { topicLabel, type SupportEntry } from '../lib/support-cases'

function StatusBadge({ color, children }: { color: 'green' | 'gray'; children: ReactNode }) {
  return (
    <Badge variant="light" size="sm" radius="sm" tt="none" fw={500} color={color} className="shrink-0">
      {children}
    </Badge>
  )
}

export function CaseStatusBadge({ status }: { status: SupportCaseStatus }) {
  return status === 'OPEN' ? (
    <StatusBadge color="green">Abierto</StatusBadge>
  ) : (
    <StatusBadge color="gray">Cerrado</StatusBadge>
  )
}

export function UnreadCount({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-ember px-1.5 font-mono text-[11px] font-semibold text-on-ember tabular-nums">
      {count}
      <span className="sr-only"> sin leer</span>
    </span>
  )
}

/** The person's own cases, open or closed, and what the assistant answered them, the latest first. */
export function SupportCaseList({
  entries,
  onCase,
  onConsultation,
  onNew,
}: {
  entries: SupportEntry[]
  onCase: (id: number) => void
  onConsultation: (id: number) => void
  onNew: () => void
}) {
  return (
    <>
      <ul data-help="soporte-casos" className="min-h-0 flex-1 divide-y divide-line-2 overflow-y-auto">
        {entries.map(entry => (
          <li key={`${entry.kind}-${entry.item.id}`}>
            {entry.kind === 'case' ? (
              <EntryRow
                about={topicLabel(entry.item.topic)}
                title={entry.item.subject}
                at={entry.at}
                unread={entry.item.unread}
                status={<CaseStatusBadge status={entry.item.status} />}
                onSelect={() => onCase(entry.item.id)}
              />
            ) : (
              <EntryRow
                about="Con el asistente"
                title={entry.item.title}
                at={entry.at}
                status={entry.item.resolvedAt && <StatusBadge color="gray">Resuelta</StatusBadge>}
                onSelect={() => onConsultation(entry.item.id)}
              />
            )}
          </li>
        ))}
      </ul>
      <div className="shrink-0 border-t border-line-2 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button
          fullWidth
          data-help="soporte-nueva soporte-mensaje"
          className="touch:h-[44px]"
          leftSection={<MessageSquarePlus className="size-4" />}
          onClick={onNew}
        >
          Nueva consulta
        </Button>
      </div>
    </>
  )
}

function EntryRow({
  about,
  title,
  at,
  unread = 0,
  status,
  onSelect,
}: {
  about: string
  title: string
  at: string
  unread?: number
  status: ReactNode
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors outline-none hover:bg-accent/60 focus-visible:bg-accent"
    >
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-faint">{about}</span>
        <span className="shrink-0 text-[12px] text-faint">{listTime(at)}</span>
      </span>
      <span className="flex items-center gap-2">
        <span
          className={cn('min-w-0 flex-1 truncate text-[14px] text-ink', unread > 0 ? 'font-semibold' : 'font-medium')}
        >
          {title}
        </span>
        <UnreadCount count={unread} />
        {status}
      </span>
    </button>
  )
}
