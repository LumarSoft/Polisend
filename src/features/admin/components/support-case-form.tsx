'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { Eye } from 'lucide-react'
import { Button, Group, Text } from '@mantine/core'
import { toast } from 'sonner'
import type { SupportTopic } from '@/types/api/support-cases'
import type { SupportDraft } from '../context/support-chat-context'
import { useOpenSupportCase } from '../hooks/use-support-cases'
import type { SupportFiles } from '../hooks/use-support-files'
import { apiErrorMessage } from '../lib/api-error-message'
import {
  isSameShare,
  MAX_SUPPORT_SHARES,
  SUPPORT_TOPICS,
  supportScreen,
  type SupportPickList,
} from '../lib/support-cases'
import { SupportComposer } from './support-composer'
import { ShareChip, SupportSharePicker } from './support-share-picker'

const listOf = (topic: SupportTopic | null) => SUPPORT_TOPICS.find(option => option.value === topic)?.list

/**
 * On to the team: a new case. With a consultation behind it there is nothing left to tell, since the team reads that
 * chat; without one, only the message is needed. The topic and what to show are there for whoever wants to be precise.
 */
export function SupportCaseForm({
  consultationId,
  unanswered,
  draft,
  onDraftChange,
  files,
  onOpened,
}: {
  /** What was asked to the assistant before. Null when it goes straight to the team. */
  consultationId: number | null
  /** It goes straight to the team because the assistant could not take the question. */
  unanswered: boolean
  draft: SupportDraft
  onDraftChange: (changes: Partial<SupportDraft>) => void
  files: SupportFiles
  onOpened: (id: number) => void
}) {
  const screen = supportScreen(usePathname())
  const openCase = useOpenSupportCase()
  const [picking, setPicking] = useState<SupportPickList | null>(null)
  const { topic, shares, text } = draft
  const hasChat = consultationId !== null

  const pickTopic = (value: SupportTopic) => {
    const next = value === topic ? null : value
    onDraftChange({ topic: next })
    // What it would be about is one step away, unless it was already said.
    setPicking(shares.length === 0 ? (listOf(next) ?? null) : null)
  }

  const send = () => {
    // A picture alone says little to whoever opens the mail.
    if (!hasChat && !text.trim()) {
      toast('Contanos en una línea qué pasó y lo mandamos.')
      return
    }
    openCase.mutate(
      {
        consultationId: consultationId ?? undefined,
        content: text.trim(),
        topic: topic ?? undefined,
        screen,
        shares,
        files: files.ready,
      },
      {
        onSuccess: ({ id }) => onOpened(id),
        onError: error => toast.error(apiErrorMessage(error, 'No se pudo enviar. Intentá de nuevo.')),
      },
    )
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">
        <div>
          <Text component="h2" fz={18} fw={600} lts="-0.01em">
            {hasChat ? 'Lo sigue el equipo de soporte' : '¿En qué te ayudamos?'}
          </Text>
          <Text size="sm" c="dimmed" mt={4}>
            {hasChat
              ? 'Mandalo así como está. Lo de abajo es opcional: nos ayuda a entenderlo más rápido.'
              : `${unanswered ? 'El asistente no puede contestar ahora, así que tu mensaje va directo al equipo.' : 'Contanos qué pasó y seguimos por acá.'} Lo de abajo es opcional: nos ayuda a entenderlo más rápido.`}
          </Text>
        </div>
        {hasChat && (
          <p
            data-help="soporte-charla"
            className="flex items-start gap-2 rounded-lg border border-line-2 bg-secondary/60 px-3 py-2.5 text-[13px] leading-snug text-ink-2"
          >
            <Eye className="mt-px size-4 shrink-0 text-ember-2" />
            Soporte va a leer toda tu charla con el asistente, capturas incluidas, para no preguntarte todo de nuevo.
          </p>
        )}

        <section data-help="soporte-tema">
          <Text component="h3" size="sm" fw={600} mb={8}>
            ¿Sobre qué es?
          </Text>
          <Group gap={6}>
            {SUPPORT_TOPICS.map(option => (
              <Button
                key={option.value}
                size="compact-sm"
                fw={500}
                variant={option.value === topic ? 'light' : 'default'}
                aria-pressed={option.value === topic}
                className="touch:h-[40px]"
                onClick={() => pickTopic(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </Group>
        </section>

        <section data-help="soporte-mostrar" className="flex flex-col gap-2">
          <Text component="h3" size="sm" fw={600}>
            ¿Es por algo puntual?
          </Text>
          {shares.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {shares.map(share => (
                <ShareChip
                  key={`${share.kind}-${share.refId}`}
                  share={share}
                  onRemove={() => onDraftChange({ shares: shares.filter(other => !isSameShare(other, share)) })}
                />
              ))}
            </div>
          )}
          {picking ? (
            <SupportSharePicker
              key={picking}
              start={picking}
              chosen={shares}
              onPick={share => {
                onDraftChange({ shares: [...shares, share] })
                setPicking(null)
              }}
              onClose={() => setPicking(null)}
            />
          ) : (
            shares.length < MAX_SUPPORT_SHARES && (
              <Button
                variant="default"
                size="sm"
                fw={500}
                className="self-start touch:h-[44px]"
                leftSection={<Eye className="size-4" />}
                onClick={() => setPicking(listOf(topic) ?? 'chats')}
              >
                {shares.length > 0 ? 'Mostrar algo más' : 'Mostrarlo'}
              </Button>
            )
          )}
          <Text size="xs" c="dimmed">
            Soporte ve solo lo que elijas, sin poder cambiarlo, hasta que se cierre el caso. Lo podés sacar cuando
            quieras.
          </Text>
        </section>
      </div>
      <SupportComposer
        tall={!hasChat}
        optional={hasChat}
        sendLabel="Enviar a soporte"
        value={text}
        onChange={value => onDraftChange({ text: value })}
        files={files}
        onSend={send}
        sending={openCase.isPending}
        placeholder={hasChat ? '¿Querés agregar algo? (opcional)' : 'Contanos qué pasó…'}
      />
    </>
  )
}
