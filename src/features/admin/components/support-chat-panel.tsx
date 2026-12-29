'use client'

import { ChevronLeft, Headset } from 'lucide-react'
import { ActionIcon, ThemeIcon } from '@mantine/core'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { SupportDraft, SupportView } from '../context/support-chat-context'
import { useSharedDialog } from '../hooks/use-shared-dialog'
import { useSupportCases, useSupportConsultations } from '../hooks/use-support-cases'
import type { SupportConsultationState } from '../hooks/use-support-consultation'
import type { SupportFiles } from '../hooks/use-support-files'
import { supportEntries } from '../lib/support-cases'
import { Crossfade } from './crossfade'
import { PanelState } from './panel-ui'
import { SupportCaseForm } from './support-case-form'
import { SupportCaseList } from './support-case-list'
import { SupportCaseThread } from './support-case-thread'
import { SupportConsultation } from './support-consultation'

interface SupportChatPanelProps {
  open: boolean
  onClose: () => void
  view: SupportView
  onViewChange: (view: SupportView) => void
  /** The question the assistant answers. Null where it cannot: whoever asks writes to the team. */
  consultation: SupportConsultationState | null
  /** Opens a consultation; null, a new one. */
  onConsultation: (id: number | null) => void
  draft: SupportDraft
  onDraftChange: (changes: Partial<SupportDraft>) => void
  files: SupportFiles
  /** The case written was opened. */
  onOpened: (id: number) => void
  /** What is being answered in each case. */
  replyTo: (id: number) => string
  onReplyChange: (id: number, text: string) => void
}

/** A guide's step or a notice drawn over the chat: touching it is not leaving the chat. */
const isAboveTheChat = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[data-tour-overlay], [role="dialog"], [data-sonner-toaster]') !== null

const SUBTITLE: Record<SupportView['kind'], string> = {
  home: 'Tus consultas',
  ask: 'Primero te responde el asistente.',
  team: 'Te respondemos por acá y te avisamos por mail.',
  case: 'Te respondemos por acá y te avisamos por mail.',
}

/** The support chat over any screen: the person's cases, a new question, and the conversation of each. */
export function SupportChatPanel({ open, onClose, ...content }: SupportChatPanelProps) {
  const { surfaceRef, close } = useSharedDialog(open, onClose)
  return (
    <Sheet open={open} onOpenChange={next => !next && void close()}>
      <SheetContent
        ref={surfaceRef}
        data-shared-surface="panel"
        side="right"
        className="gap-0 overflow-hidden border-l border-line-2 bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[468px]"
        onOpenAutoFocus={event => event.preventDefault()}
        onInteractOutside={event => {
          if (isAboveTheChat(event.target)) event.preventDefault()
        }}
      >
        <SupportChatContent {...content} onNavigate={() => void close()} />
      </SheetContent>
    </Sheet>
  )
}

function SupportChatContent({
  view,
  onViewChange,
  consultation,
  onConsultation,
  draft,
  onDraftChange,
  files,
  onOpened,
  replyTo,
  onReplyChange,
  onNavigate,
}: Omit<SupportChatPanelProps, 'open' | 'onClose'> & { onNavigate: () => void }) {
  const { data: cases, isLoading: loadingCases, isError, refetch } = useSupportCases()
  const { data: consultations, isLoading: loadingConsultations } = useSupportConsultations(consultation !== null)
  const isLoading = loadingCases || loadingConsultations
  const entries = supportEntries(cases ?? [], consultations ?? [])
  const hasEntries = entries.length > 0
  // Without anything yet there is nothing to list: straight to writing.
  const asked = view.kind === 'home' && !isLoading && !isError && !hasEntries ? 'ask' : view.kind
  const shown = asked === 'ask' && !consultation ? 'team' : asked
  const goHome = () => onViewChange({ kind: 'home' })
  // From the way to the team, back to the question it comes from.
  const goBack = shown === 'team' && consultation ? () => onViewChange({ kind: 'ask' }) : hasEntries ? goHome : null

  return (
    <>
      <SheetHeader className="flex-row items-center gap-2.5 border-b border-line-2 py-3 pr-14 pl-4">
        {shown !== 'home' && goBack ? (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            className="-ml-1.5 touch:size-[44px]"
            onClick={goBack}
            aria-label="Volver"
            title="Volver"
          >
            <ChevronLeft className="size-5" />
          </ActionIcon>
        ) : (
          <ThemeIcon variant="light" size={34} radius="md">
            <Headset className="size-4.5" />
          </ThemeIcon>
        )}
        <div className="min-w-0">
          <SheetTitle className="text-[15px] font-semibold">Soporte de Polisend</SheetTitle>
          <SheetDescription className="truncate text-[12.5px]">{SUBTITLE[shown]}</SheetDescription>
        </div>
      </SheetHeader>

      <Crossfade
        swapKey={view.kind === 'case' ? `case-${view.id}` : shown === 'home' && isLoading ? 'loading' : shown}
        fill
      >
        {view.kind === 'case' ? (
          <SupportCaseThread
            id={view.id}
            reply={replyTo(view.id)}
            onReplyChange={text => onReplyChange(view.id, text)}
            onBack={goHome}
            onNavigate={onNavigate}
          />
        ) : shown === 'team' ? (
          <SupportCaseForm
            consultationId={consultation?.assistant.conversationId ?? null}
            unanswered={consultation !== null}
            draft={draft}
            onDraftChange={onDraftChange}
            files={files}
            onOpened={onOpened}
          />
        ) : shown === 'ask' && consultation ? (
          <SupportConsultation
            consultation={consultation}
            draft={draft}
            onDraftChange={onDraftChange}
            files={files}
            onNavigate={onNavigate}
          />
        ) : isLoading ? (
          <PanelState kind="loading" skeleton="rows" bare />
        ) : isError && !cases ? (
          <PanelState kind="error" bare title="No se pudieron cargar tus consultas." onRetry={() => void refetch()} />
        ) : (
          <SupportCaseList
            entries={entries}
            onCase={id => onViewChange({ kind: 'case', id })}
            onConsultation={onConsultation}
            onNew={() => onConsultation(null)}
          />
        )}
      </Crossfade>
    </>
  )
}
