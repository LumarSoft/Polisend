'use client'

import { useState } from 'react'
import { ArrowLeft, Lock } from 'lucide-react'
import { ActionIcon, Button, SegmentedControl, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import type { PlatformSupportCaseThread, PlatformSupportMessage, SupportShare } from '@/types/api/support-cases'
import { useCloseAsTeam, usePlatformSupportCase, useReplyAsTeam } from '../hooks/use-platform-support'
import { useSupportFiles } from '../hooks/use-support-files'
import { apiErrorMessage } from '../lib/api-error-message'
import { roleLabel } from '../lib/roles'
import { screenTitle } from '../lib/screen-titles'
import { SHARE_KIND_LABEL, topicLabel } from '../lib/support-cases'
import { PanelState } from './panel-ui'
import { CaseStatusBadge } from './support-case-list'
import { SupportComposer } from './support-composer'
import { SupportMessages } from './support-messages'
import { ShareIcon } from './support-share-picker'
import { SupportSharedData } from './support-shared-data'

/** Room for the chat and what was shared side by side, next to the list. */
const SIDE_BY_SIDE = '(min-width: 1200px)'

const personName = ({ user }: PlatformSupportCaseThread) => user.name ?? user.email

function eventText(thread: PlatformSupportCaseThread, { kind, side, content, author }: PlatformSupportMessage): string {
  const who = side === 'TEAM' ? (author?.name ?? 'Soporte') : personName(thread)
  switch (kind) {
    case 'SHARE_GRANTED':
      return `${who} te deja ver «${content}»`
    case 'SHARE_ENDED':
      return `${who} dejó de mostrar «${content}»`
    case 'CLOSED':
      return `${who} cerró el caso`
    case 'HANDED_OVER':
      return `${who} pidió hablar con soporte`
    default:
      return `${who} volvió a abrir el caso`
  }
}

/** A case as the platform attends it: who asks and from where, the chat, and what they let us see. */
export function SupportDeskCase({ id, onBack }: { id: number; onBack: () => void }) {
  const { data: thread, isError, error, refetch } = usePlatformSupportCase(id)
  const sideBySide = useMediaQuery(SIDE_BY_SIDE, false, { getInitialValueInEffect: false })
  const [tab, setTab] = useState<'chat' | 'shared'>('chat')

  if (!thread) {
    if (!isError) return <PanelState kind="loading" bare title="Cargando el caso" />
    const gone = error instanceof ApiError && error.status === 404
    return (
      <PanelState
        kind="error"
        bare
        title={gone ? 'Ese caso no existe.' : 'No se pudo cargar el caso.'}
        onRetry={gone ? undefined : () => void refetch()}
      />
    )
  }

  const hasShares = thread.shares.length > 0
  const showChat = sideBySide || !hasShares || tab === 'chat'
  const showShared = hasShares && (sideBySide || tab === 'shared')

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CaseHeader thread={thread} onBack={onBack} />
      {hasShares && !sideBySide && (
        <div className="shrink-0 border-b border-line-2 px-4 py-2">
          <SegmentedControl
            fullWidth
            size="sm"
            value={tab}
            onChange={value => setTab(value === 'shared' ? 'shared' : 'chat')}
            data={[
              { value: 'chat', label: 'Conversación' },
              { value: 'shared', label: 'Lo que mostró' },
            ]}
          />
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        {showChat && <CaseChat thread={thread} />}
        {showShared && (
          <SharedColumn thread={thread} className={cn(sideBySide && 'w-[44%] max-w-[560px] border-l border-line-2')} />
        )}
      </div>
    </div>
  )
}

function CaseHeader({ thread, onBack }: { thread: PlatformSupportCaseThread; onBack: () => void }) {
  const closing = useCloseAsTeam(thread.id)
  const facts = [
    thread.organization.name,
    roleLabel(thread.user.role),
    topicLabel(thread.topic),
    thread.screen && `Desde ${screenTitle(thread.screen)}`,
  ].filter(Boolean)
  return (
    <header className="flex shrink-0 flex-wrap items-start gap-2 border-b border-line-2 px-4 py-3">
      <ActionIcon
        variant="subtle"
        color="gray"
        size="lg"
        className="-ml-2 lg:hidden touch:size-[44px]"
        onClick={onBack}
        aria-label="Volver a los casos"
      >
        <ArrowLeft className="size-5" />
      </ActionIcon>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Text component="h2" fz={16} fw={600} lh={1.3} truncate>
            {personName(thread)}
          </Text>
          <CaseStatusBadge status={thread.status} />
        </div>
        {/* Who to write to if they never come back to the panel. */}
        {thread.user.name && (
          <Text size="xs" c="dimmed" truncate>
            {thread.user.email}
          </Text>
        )}
        <Text size="xs" c="dimmed" mt={2}>
          {facts.join(' · ')}
        </Text>
      </div>
      {thread.status === 'OPEN' && (
        <Button
          variant="default"
          size="xs"
          className="shrink-0 touch:h-[44px]"
          leftSection={<Lock className="size-3.5" />}
          loading={closing.isPending}
          onClick={() =>
            closing.mutate(undefined, {
              onSuccess: () => toast.success('Caso cerrado'),
              onError: error => toast.error(apiErrorMessage(error)),
            })
          }
        >
          Cerrar caso
        </Button>
      )}
      {thread.summary && (
        <p className="w-full rounded-lg border border-iris-ring bg-iris-soft px-3 py-2 text-[13px] leading-snug text-ink-2">
          <span className="font-medium text-iris-ink">Lo que habló con el asistente:</span> {thread.summary}
        </p>
      )}
    </header>
  )
}

function CaseChat({ thread }: { thread: PlatformSupportCaseThread }) {
  const sending = useReplyAsTeam(thread.id)
  const files = useSupportFiles()
  const [reply, setReply] = useState('')
  const isOpen = thread.status === 'OPEN'

  const send = () =>
    sending.mutate(
      { content: reply.trim(), files: files.ready },
      {
        onSuccess: () => {
          setReply('')
          files.clear()
        },
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo enviar. Intentá de nuevo.')),
      },
    )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <SupportMessages
        messages={thread.messages}
        mine="TEAM"
        nameOf={({ side, author }) => (side === 'TEAM' ? (author?.name ?? 'Soporte') : null)}
        eventText={message => eventText(thread, message)}
      />
      <SupportComposer
        value={reply}
        onChange={setReply}
        files={files}
        onSend={send}
        sending={sending.isPending}
        placeholder={isOpen ? 'Respondé como Soporte de Polisend…' : 'Escribí para volver a abrir el caso…'}
      />
    </div>
  )
}

/** What the person let us see: the live ones to pick from, the ended ones only by name. */
function SharedColumn({ thread, className }: { thread: PlatformSupportCaseThread; className?: string }) {
  const live = thread.shares.filter(share => share.endedAt === null)
  // Shown twice, named once.
  const ended = thread.shares.filter(
    ({ kind, label }, index, all) => index === all.findIndex(other => other.kind === kind && other.label === label),
  )
  const [picked, setPicked] = useState<number | null>(null)
  // The first one until another is picked: showing something more does not take away what is being read.
  const shown = live.find(share => share.id === picked) ?? live[0]

  return (
    <section aria-label="Lo que mostró" className={cn('flex min-h-0 min-w-0 flex-1 flex-col', className)}>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line-2 px-4 py-2">
        {live.map(share => (
          <Button
            key={share.id}
            size="compact-sm"
            fw={500}
            variant={share.id === shown?.id ? 'light' : 'default'}
            aria-pressed={share.id === shown?.id}
            className="max-w-full touch:h-[40px]"
            leftSection={<ShareIcon kind={share.kind} className="size-3.5" />}
            onClick={() => setPicked(share.id)}
          >
            {SHARE_KIND_LABEL[share.kind]}: {share.label}
          </Button>
        ))}
        {live.length === 0 && (
          <Text size="xs" c="dimmed">
            Ya no hay permiso para ver lo que mostró.
          </Text>
        )}
      </div>
      {shown ? (
        // One of its own per share: nothing of the one before stays on screen.
        <SupportSharedData key={shown.id} caseId={thread.id} shareId={shown.id} />
      ) : (
        <EndedShares shares={ended} />
      )}
    </section>
  )
}

function EndedShares({ shares }: { shares: SupportShare[] }) {
  return (
    <ul className="flex flex-col gap-1 p-4">
      {shares.map(share => (
        <li key={share.id} className="flex items-center gap-2 text-[13px] text-faint">
          <ShareIcon kind={share.kind} className="size-3.5" />
          <span className="min-w-0 truncate">
            {SHARE_KIND_LABEL[share.kind]}: {share.label}
          </span>
        </li>
      ))}
    </ul>
  )
}
