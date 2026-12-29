'use client'

import { ChevronLeft, Headset } from 'lucide-react'
import { ActionIcon, ThemeIcon } from '@mantine/core'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { SupportDraft, SupportView } from '../context/support-chat-context'
import { useSharedDialog } from '../hooks/use-shared-dialog'
import { useSupportCases } from '../hooks/use-support-cases'
import type { SupportFiles } from '../hooks/use-support-files'
import { Crossfade } from './crossfade'
import { PanelState } from './panel-ui'
import { SupportCaseForm } from './support-case-form'
import { SupportCaseList } from './support-case-list'
import { SupportCaseThread } from './support-case-thread'

interface SupportChatPanelProps {
  open: boolean
  onClose: () => void
  view: SupportView
  onViewChange: (view: SupportView) => void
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

/** The support chat over any screen: the person's cases, a new one, and the conversation of each. */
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
        <SupportChatContent {...content} />
      </SheetContent>
    </Sheet>
  )
}

function SupportChatContent({
  view,
  onViewChange,
  draft,
  onDraftChange,
  files,
  onOpened,
  replyTo,
  onReplyChange,
}: Omit<SupportChatPanelProps, 'open' | 'onClose'>) {
  const { data: cases, isLoading, isError, refetch } = useSupportCases()
  const hasCases = (cases?.length ?? 0) > 0
  // Without any case yet there is nothing to list: straight to writing.
  const shown = view.kind === 'home' && cases && !hasCases ? 'new' : view.kind
  const goHome = () => onViewChange({ kind: 'home' })

  return (
    <>
      <SheetHeader className="flex-row items-center gap-2.5 border-b border-line-2 py-3 pr-14 pl-4">
        {shown !== 'home' && hasCases ? (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            className="-ml-1.5 touch:size-[44px]"
            onClick={goHome}
            aria-label="Volver a tus consultas"
            title="Tus consultas"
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
          <SheetDescription className="truncate text-[12.5px]">
            {shown === 'home' ? 'Tus consultas' : 'Te respondemos por acá y te avisamos por mail.'}
          </SheetDescription>
        </div>
      </SheetHeader>

      <Crossfade swapKey={view.kind === 'case' ? `case-${view.id}` : isLoading ? 'loading' : shown} fill>
        {view.kind === 'case' ? (
          <SupportCaseThread
            id={view.id}
            reply={replyTo(view.id)}
            onReplyChange={text => onReplyChange(view.id, text)}
            onBack={goHome}
          />
        ) : shown === 'new' ? (
          <SupportCaseForm draft={draft} onDraftChange={onDraftChange} files={files} onOpened={onOpened} />
        ) : isLoading ? (
          <PanelState kind="loading" skeleton="rows" bare />
        ) : isError && !cases ? (
          <PanelState kind="error" bare title="No se pudieron cargar tus consultas." onRetry={() => void refetch()} />
        ) : (
          <SupportCaseList
            cases={cases ?? []}
            onSelect={id => onViewChange({ kind: 'case', id })}
            onNew={() => onViewChange({ kind: 'new' })}
          />
        )}
      </Crossfade>
    </>
  )
}
