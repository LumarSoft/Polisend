'use client'

import { useState } from 'react'
import { Eye, Lock } from 'lucide-react'
import { Button, Group, Text } from '@mantine/core'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api-client'
import type { SupportMessage } from '@/types/api/support-cases'
import {
  useCloseSupportCase,
  useEndSupportShare,
  useReplySupportCase,
  useShareInCase,
  useSupportCase,
} from '../hooks/use-support-cases'
import { useSupportFiles } from '../hooks/use-support-files'
import { apiErrorMessage } from '../lib/api-error-message'
import { MAX_SUPPORT_SHARES, SUPPORT_TOPICS, topicLabel } from '../lib/support-cases'
import { PanelState } from './panel-ui'
import { CaseStatusBadge } from './support-case-list'
import { SupportComposer } from './support-composer'
import { SupportMessages } from './support-messages'
import { ShareChip, SupportSharePicker } from './support-share-picker'

function eventText({ kind, side, content }: SupportMessage): string {
  const mine = side === 'CUSTOMER'
  switch (kind) {
    case 'SHARE_GRANTED':
      return `Soporte puede ver «${content}»`
    case 'SHARE_ENDED':
      return `Soporte dejó de ver «${content}»`
    case 'CLOSED':
      return mine ? 'Cerraste el caso' : 'Soporte cerró el caso'
    case 'HANDED_OVER':
      return 'Se lo pasaste a soporte'
    default:
      return mine ? 'Volviste a abrir el caso' : 'Soporte volvió a abrir el caso'
  }
}

/** One of the person's cases: the conversation, live, and what support may see while it is open. */
export function SupportCaseThread({
  id,
  reply,
  onReplyChange,
  onBack,
  onNavigate,
}: {
  id: number
  reply: string
  onReplyChange: (text: string) => void
  onBack: () => void
  onNavigate: () => void
}) {
  const { data: thread, isError, error, refetch } = useSupportCase(id)
  const sending = useReplySupportCase(id)
  const sharing = useShareInCase(id)
  const ending = useEndSupportShare(id)
  const closing = useCloseSupportCase(id)
  const files = useSupportFiles()
  const [picking, setPicking] = useState(false)

  if (!thread) {
    if (!isError) return <PanelState kind="loading" bare title="Cargando la conversación" />
    const gone = error instanceof ApiError && error.status === 404
    return (
      <PanelState
        kind="error"
        bare
        title={gone ? 'Ese caso no está entre los tuyos.' : 'No se pudo cargar la conversación.'}
        onRetry={gone ? undefined : () => void refetch()}
        action={
          gone ? (
            <Button size="xs" variant="light" onClick={onBack}>
              Ver mis consultas
            </Button>
          ) : undefined
        }
      />
    )
  }

  const isOpen = thread.status === 'OPEN'
  const seen = thread.shares.filter(share => share.endedAt === null)
  const failed = (failure: Error) => toast.error(apiErrorMessage(failure))

  const send = () =>
    sending.mutate(
      { content: reply.trim(), files: files.ready },
      {
        onSuccess: () => {
          onReplyChange('')
          files.clear()
        },
        onError: failure => toast.error(apiErrorMessage(failure, 'No se pudo enviar. Intentá de nuevo.')),
      },
    )

  return (
    <>
      <div className="shrink-0 border-b border-line-2 px-4 py-2.5">
        <Group gap="xs" wrap="nowrap">
          <Text size="sm" fw={600} truncate className="min-w-0 flex-1">
            {topicLabel(thread.topic)}
          </Text>
          <CaseStatusBadge status={thread.status} />
          {isOpen && (
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              fw={500}
              className="shrink-0 touch:h-[44px]"
              leftSection={<Lock className="size-3.5" />}
              loading={closing.isPending}
              onClick={() => closing.mutate(undefined, { onError: failed })}
            >
              Cerrar caso
            </Button>
          )}
        </Group>
        {isOpen && (
          <div data-help="soporte-permisos" className="mt-2 flex flex-wrap items-center gap-1.5">
            {seen.length > 0 && (
              <Text size="xs" c="dimmed" className="w-full">
                Soporte puede ver, hasta que se cierre el caso:
              </Text>
            )}
            {seen.map(share => (
              <ShareChip
                key={share.id}
                share={share}
                removing={ending.isPending && ending.variables === share.id}
                onRemove={() => ending.mutate(share.id, { onError: failed })}
              />
            ))}
            {!picking && seen.length < MAX_SUPPORT_SHARES && (
              <Button
                variant="default"
                size="compact-sm"
                fw={500}
                className="touch:h-[40px]"
                leftSection={<Eye className="size-3.5" />}
                onClick={() => setPicking(true)}
              >
                {seen.length > 0 ? 'Mostrar algo más' : 'Mostrarle algo a soporte'}
              </Button>
            )}
          </div>
        )}
        {isOpen && picking && (
          <div className="mt-2">
            <SupportSharePicker
              start={SUPPORT_TOPICS.find(option => option.value === thread.topic)?.list ?? 'chats'}
              chosen={[]}
              picking={sharing.isPending}
              onPick={share => sharing.mutate(share, { onSuccess: () => setPicking(false), onError: failed })}
              onClose={() => setPicking(false)}
            />
          </div>
        )}
      </div>

      <SupportMessages
        messages={thread.messages}
        mine="CUSTOMER"
        nameOf={message => (message.side === 'TEAM' ? 'Soporte de Polisend' : null)}
        eventText={eventText}
        onNavigate={onNavigate}
      >
        {!isOpen && (
          <Text size="xs" c="dimmed" ta="center" mt="xs" className="mx-auto max-w-[320px]">
            Soporte ya no ve nada de lo que mostraste. Si escribís de nuevo, el caso se vuelve a abrir.
          </Text>
        )}
      </SupportMessages>

      <SupportComposer
        value={reply}
        onChange={onReplyChange}
        files={files}
        onSend={send}
        sending={sending.isPending}
        placeholder={isOpen ? 'Escribí un mensaje…' : 'Escribí para volver a abrir el caso…'}
      />
    </>
  )
}
