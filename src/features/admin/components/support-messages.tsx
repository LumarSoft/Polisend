'use client'

import { Fragment, type ReactNode } from 'react'
import { Eye, EyeOff, FileText, Headset, Lock, LockOpen, type LucideIcon } from 'lucide-react'
import { apiAssetUrl } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import type { SupportAttachment, SupportMessage, SupportSide } from '@/types/api/support-cases'
import { useFollowEnd } from '../hooks/use-follow-end'
import { dayLabel, fileSize, isSameDay, messageTime } from '../lib/inbox-format'
import { viewPhoto } from '../lib/photo-viewer'
import { AssistantReply } from './assistant-message'
import { AssistantVisualCard } from './assistant-visual'
import { FadeImage } from './fade-image'
import { InboxMessageText } from './inbox-message-text'

const EVENT_ICON: Record<Exclude<SupportMessage['kind'], 'TEXT'>, LucideIcon> = {
  SHARE_GRANTED: Eye,
  SHARE_ENDED: EyeOff,
  CLOSED: Lock,
  REOPENED: LockOpen,
  HANDED_OVER: Headset,
}

function Attachment({ file }: { file: SupportAttachment }) {
  const url = apiAssetUrl(file.url)
  if (file.kind === 'image') {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        onClick={viewPhoto}
        title={file.name}
        className="block overflow-hidden rounded-lg border border-line-2 bg-secondary"
      >
        <FadeImage
          src={url}
          alt={file.name}
          data-shared="photo"
          loadingClassName="h-40 w-52"
          className="max-h-56 max-w-full object-cover"
        />
      </a>
    )
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="flex max-w-[240px] items-center gap-2 rounded-lg border border-line-2 bg-background px-2.5 py-2 transition-colors hover:border-ember-ring"
    >
      <FileText className="size-5 shrink-0 text-ember-2" />
      <span className="min-w-0">
        <span className="block truncate text-[12.5px] font-medium text-ink">{file.name}</span>
        <span className="block text-[12px] text-faint">{fileSize(file.size)}</span>
      </span>
    </a>
  )
}

function Bubble({ message, mine, name }: { message: SupportMessage; mine: boolean; name: string | null }) {
  return (
    <div className={cn('flex flex-col gap-1', mine ? 'items-end' : 'items-start')}>
      {name && <span className="px-1 text-[12px] font-medium text-faint">{name}</span>}
      <div
        className={cn(
          'flex max-w-[86%] flex-col gap-1.5 rounded-xl border px-3 py-2 text-[14px] leading-normal text-ink-2',
          '[--wa-link:var(--color-ember-2)] [&_a]:underline [&_a]:underline-offset-2',
          mine ? 'rounded-br-sm border-ember-ring bg-ember-soft' : 'rounded-bl-sm border-line-2 bg-card',
        )}
      >
        {message.attachments.map(file => (
          <Attachment key={file.id} file={file} />
        ))}
        {message.content && <InboxMessageText text={message.content} />}
        <span className="self-end font-mono text-[11px] text-faint tabular-nums">{messageTime(message.createdAt)}</span>
      </div>
    </div>
  )
}

/** What the assistant had answered before the team came in, in its own colors: nobody of the platform wrote it. */
function AssistantAnswer({ message, onNavigate }: { message: SupportMessage; onNavigate: () => void }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="px-1 text-[12px] font-medium text-iris-ink">Asistente</span>
      <div className="flex max-w-[92%] min-w-0 flex-col gap-2 rounded-xl rounded-bl-sm border border-iris-ring bg-card px-3 py-2 text-[13.5px] leading-normal text-ink-2">
        <AssistantReply content={message.content} onNavigate={onNavigate} />
        {message.visuals.map(visual => (
          <AssistantVisualCard key={visual.id} visual={visual} />
        ))}
        <span className="self-end font-mono text-[11px] text-faint tabular-nums">{messageTime(message.createdAt)}</span>
      </div>
    </div>
  )
}

const stay = () => undefined

interface SupportMessagesProps<M extends SupportMessage> {
  messages: M[]
  /** Whose screen this is: its messages go on the right. */
  mine: SupportSide
  /** Over the first of several in a row. Null when it goes without saying. */
  nameOf: (message: M) => string | null
  /** What a permission, a closing or a reopening says in the thread. */
  eventText: (message: M) => string
  /** A link of the assistant's answers was followed. */
  onNavigate?: () => void
  /** After the last message. */
  children?: ReactNode
}

/** The thread of a case, the same for whoever asked and for the platform. It follows new messages unless scrolled up. */
export function SupportMessages<M extends SupportMessage>({
  messages,
  mine,
  nameOf,
  eventText,
  onNavigate = stay,
  children,
}: SupportMessagesProps<M>) {
  const follow = useFollowEnd(messages.at(-1)?.id)

  return (
    <div {...follow} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
      <div role="log" aria-label="Mensajes" className="flex flex-col gap-2">
        {messages.map((message, index) => {
          const previous = messages[index - 1]
          const newDay = !previous || !isSameDay(previous.createdAt, message.createdAt)
          if (message.kind !== 'TEXT') {
            const Icon = EVENT_ICON[message.kind]
            return (
              <Fragment key={message.id}>
                {newDay && <Day iso={message.createdAt} />}
                <p className="mx-auto my-1 max-w-[92%] text-center text-[12.5px] leading-snug text-balance break-words text-faint">
                  <Icon className="mr-1.5 inline size-3.5 align-[-2px]" />
                  {eventText(message)} ·{' '}
                  <span className="font-mono tabular-nums">{messageTime(message.createdAt)}</span>
                </p>
              </Fragment>
            )
          }
          const name = nameOf(message)
          const follows = !newDay && previous.kind === 'TEXT' && previous.side === message.side
          return (
            <Fragment key={message.id}>
              {newDay && <Day iso={message.createdAt} />}
              {message.side === 'ASSISTANT' ? (
                <AssistantAnswer message={message} onNavigate={onNavigate} />
              ) : (
                <Bubble
                  message={message}
                  mine={message.side === mine}
                  name={follows && nameOf(previous) === name ? null : name}
                />
              )}
            </Fragment>
          )
        })}
        {children}
      </div>
    </div>
  )
}

function Day({ iso }: { iso: string }) {
  return <p className="my-1.5 text-center text-[12px] font-medium text-faint">{dayLabel(iso)}</p>
}
