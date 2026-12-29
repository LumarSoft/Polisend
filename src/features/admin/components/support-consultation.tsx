'use client'

import { useEffect, useState } from 'react'
import { Check, CircleCheck, Headset } from 'lucide-react'
import { Button, Text } from '@mantine/core'
import type { SupportDraft } from '../context/support-chat-context'
import { useFollowEnd } from '../hooks/use-follow-end'
import type { SupportConsultationState } from '../hooks/use-support-consultation'
import type { SupportFiles } from '../hooks/use-support-files'
import { MAX_QUESTION } from '../lib/assistant-format'
import { isSameShare } from '../lib/support-cases'
import { AssistantMark } from './assistant-mark'
import { AssistantTurn, savedSteps, UnfinishedTurn, UserBubble } from './assistant-message'
import { PanelState } from './panel-ui'
import { SupportComposer } from './support-composer'
import { ShareChip } from './support-share-picker'

/** After this long without a word, waiting stops being the only thing to do. */
const SLOW_MS = 30_000

function useTakesLong(waiting: boolean): boolean {
  const [long, setLong] = useState(false)
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setLong(true), SLOW_MS)
    return () => {
      clearTimeout(timer)
      setLong(false)
    }
  }, [waiting])
  return long
}

/**
 * The first step of the support chat: the assistant answers, and under each answer the person says whether it was
 * solved or goes on to the team.
 */
export function SupportConsultation({
  consultation,
  draft,
  onDraftChange,
  files,
  onNavigate,
}: {
  consultation: SupportConsultationState
  draft: SupportDraft
  onDraftChange: (changes: Partial<SupportDraft>) => void
  files: SupportFiles
  /** A link of an answer was followed: the chat gets out of the way. */
  onNavigate: () => void
}) {
  const { assistant, uploading } = consultation
  const { messages, live, streaming } = assistant
  const written = (live?.text.length ?? 0) + (live?.steps.length ?? 0) + (live?.actions.length ?? 0)
  const follow = useFollowEnd(messages.length * 100_000 + written, live?.streaming ? live.question : null)
  const slow = useTakesLong(streaming && !live?.text)
  const isNew = messages.length === 0 && !live
  const last = messages.at(-1)
  const answered = !live && last?.role === 'assistant'

  if (assistant.loading) return <PanelState kind="loading" bare title="Cargando la consulta" />
  if (assistant.failed) {
    return <PanelState kind="error" bare title="No se pudo cargar la consulta." onRetry={assistant.reload} />
  }

  const turnProps = {
    busyActions: assistant.busyActions,
    onConfirm: assistant.confirm,
    onCancel: assistant.cancel,
    onUndo: streaming ? undefined : (id: number) => consultation.askThis(`Deshacé el cambio de la propuesta #${id}`),
    onNavigate,
    onAsk: streaming ? undefined : consultation.askThis,
  }

  return (
    <>
      <div {...follow} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">
        {isNew ? (
          <Welcome draft={draft} onDraftChange={onDraftChange} />
        ) : (
          <div role="log" aria-label="Tu consulta" className="flex flex-col gap-6">
            {messages.map(message =>
              message.role === 'user' ? (
                <UserBubble key={message.id} content={message.content} attachments={message.attachments} />
              ) : (
                <AssistantTurn
                  key={message.id}
                  content={message.content}
                  steps={savedSteps(message)}
                  actions={message.actions}
                  visuals={message.visuals}
                  latest={answered && message.id === last.id}
                  {...turnProps}
                />
              ),
            )}
            {live && (
              <>
                <UserBubble content={live.question} attachments={live.attachments} />
                <AssistantTurn
                  content={live.text}
                  steps={live.steps}
                  actions={live.actions}
                  visuals={live.visuals}
                  live={live.streaming}
                  failed={!!live.error}
                  latest
                  {...turnProps}
                  footer={<UnfinishedTurn live={live} onRetry={consultation.askAgain} />}
                />
              </>
            )}
            {(!streaming || slow) && (
              // Under the answer's text, not under its face.
              <div className="-mt-2 flex flex-col gap-2 pl-[38px]">
                {assistant.resolved && (
                  <Text size="xs" c="dimmed" className="flex items-center gap-1.5">
                    <CircleCheck className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    Quedó como resuelta. Si vuelve a pasar, escribí acá mismo.
                  </Text>
                )}
                {slow && (
                  <Text size="xs" c="dimmed">
                    Está tardando más de lo normal. Si no querés esperar, pasáselo al equipo.
                  </Text>
                )}
                <div className="flex flex-wrap gap-2">
                  {answered && !assistant.resolved && (
                    <Button
                      variant="default"
                      size="xs"
                      data-help="soporte-resuelto"
                      className="touch:h-[44px]"
                      leftSection={<Check className="size-3.5" />}
                      loading={consultation.resolving}
                      onClick={consultation.resolve}
                    >
                      Se resolvió
                    </Button>
                  )}
                  <Button
                    variant="light"
                    size="xs"
                    data-help="soporte-hablar"
                    className="touch:h-[44px]"
                    leftSection={<Headset className="size-3.5" />}
                    onClick={consultation.talkToTeam}
                  >
                    Hablar con soporte
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <SupportComposer
        tall={isNew}
        value={draft.text}
        onChange={text => onDraftChange({ text })}
        files={files}
        onSend={() => void consultation.ask()}
        onStop={streaming ? assistant.stop : undefined}
        sending={uploading}
        maxLength={MAX_QUESTION}
        placeholder={isNew ? 'Contanos qué pasó…' : 'Contestale al asistente…'}
      />
    </>
  )
}

function Welcome({
  draft,
  onDraftChange,
}: {
  draft: SupportDraft
  onDraftChange: (changes: Partial<SupportDraft>) => void
}) {
  return (
    <div className="flex flex-col items-start gap-3">
      <AssistantMark size={40} />
      <div>
        <Text component="h2" fz={18} fw={600} lts="-0.01em">
          ¿En qué te ayudamos?
        </Text>
        <Text size="sm" c="dimmed" mt={4}>
          Contanos qué pasó, con una captura si tenés. Primero te responde el asistente, al momento y sin gastar tokens.
          Si no alcanza, lo pasás al equipo de soporte desde acá mismo.
        </Text>
      </div>
      {draft.shares.length > 0 && (
        <div className="flex max-w-full flex-wrap items-center gap-1.5">
          <Text size="xs" c="dimmed">
            Sobre
          </Text>
          {draft.shares.map(share => (
            <ShareChip
              key={`${share.kind}-${share.refId}`}
              share={share}
              removeLabel="Que no sea sobre esto"
              onRemove={() => onDraftChange({ shares: draft.shares.filter(other => !isSameShare(other, share)) })}
            />
          ))}
        </div>
      )}
    </div>
  )
}
