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
 * A new case. Only the message is needed: the topic and what to show are there for whoever wants to be precise.
 */
export function SupportCaseForm({
  draft,
  onDraftChange,
  files,
  onOpened,
}: {
  draft: SupportDraft
  onDraftChange: (changes: Partial<SupportDraft>) => void
  files: SupportFiles
  onOpened: (id: number) => void
}) {
  const screen = supportScreen(usePathname())
  const openCase = useOpenSupportCase()
  const [picking, setPicking] = useState<SupportPickList | null>(null)
  const { topic, shares, text } = draft

  const pickTopic = (value: SupportTopic) => {
    const next = value === topic ? null : value
    onDraftChange({ topic: next })
    // What it would be about is one step away, unless it was already said.
    setPicking(shares.length === 0 ? (listOf(next) ?? null) : null)
  }

  const send = () => {
    // A picture alone says little to whoever opens the mail.
    if (!text.trim()) {
      toast('Contanos en una línea qué pasó y lo mandamos.')
      return
    }
    openCase.mutate(
      { content: text.trim(), topic: topic ?? undefined, screen, shares, files: files.ready },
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
            ¿En qué te ayudamos?
          </Text>
          <Text size="sm" c="dimmed" mt={4}>
            Contanos qué pasó y seguimos por acá. Lo de abajo es opcional: nos ayuda a entenderlo más rápido.
          </Text>
        </div>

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
        tall
        value={text}
        onChange={value => onDraftChange({ text: value })}
        files={files}
        onSend={send}
        sending={openCase.isPending}
        placeholder="Contanos qué pasó…"
      />
    </>
  )
}
