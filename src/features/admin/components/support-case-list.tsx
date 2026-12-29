'use client'

import { MessageSquarePlus } from 'lucide-react'
import { Badge, Button } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { SupportCase, SupportCaseStatus } from '@/types/api/support-cases'
import { listTime } from '../lib/inbox-format'
import { topicLabel } from '../lib/support-cases'

export function CaseStatusBadge({ status }: { status: SupportCaseStatus }) {
  const open = status === 'OPEN'
  return (
    <Badge
      variant="light"
      size="sm"
      radius="sm"
      tt="none"
      fw={500}
      color={open ? 'green' : 'gray'}
      className="shrink-0"
    >
      {open ? 'Abierto' : 'Cerrado'}
    </Badge>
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

/** The person's own cases, open or closed, the latest first. */
export function SupportCaseList({
  cases,
  onSelect,
  onNew,
}: {
  cases: SupportCase[]
  onSelect: (id: number) => void
  onNew: () => void
}) {
  return (
    <>
      <ul data-help="soporte-casos" className="min-h-0 flex-1 divide-y divide-line-2 overflow-y-auto">
        {cases.map(item => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item.id)}
              className="flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors outline-none hover:bg-accent/60 focus-visible:bg-accent"
            >
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-faint">{topicLabel(item.topic)}</span>
                <span className="shrink-0 text-[12px] text-faint">{listTime(item.lastMessageAt)}</span>
              </span>
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate text-[14px] text-ink',
                    item.unread > 0 ? 'font-semibold' : 'font-medium',
                  )}
                >
                  {item.subject}
                </span>
                <UnreadCount count={item.unread} />
                <CaseStatusBadge status={item.status} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="shrink-0 border-t border-line-2 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button
          fullWidth
          data-help="soporte-nueva"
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
