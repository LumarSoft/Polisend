'use client'

import { useState } from 'react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { shownAssistantLauncher } from '@/lib/assistant-launcher'
import { cn } from '@/lib/utils'
import type { AssistantOpenRecord } from '@/types/api/assistant'
import type { AssistantState } from '../hooks/use-assistant'
import { useSharedDialog } from '../hooks/use-shared-dialog'
import { AssistantConversation } from './assistant-conversation'

interface AssistantPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  assistant: AssistantState
  plan: { included: boolean; availableIn: string | null; byRole?: boolean }
  route?: string
  /** The screen the person is on and the sheet open on it: what the assistant sees with each question. */
  screen?: string
  record?: AssistantOpenRecord
  draft: string
  onDraftChange: (draft: string) => void
}

const EXPANDED_KEY = 'assistant_panel_expanded'

/** Whether the person left the panel wide; without storage, narrow. */
function readExpanded(): boolean {
  try {
    return localStorage.getItem(EXPANDED_KEY) === '1'
  } catch {
    return false
  }
}

function writeExpanded(expanded: boolean) {
  try {
    localStorage.setItem(EXPANDED_KEY, expanded ? '1' : '0')
  } catch {
    // Without storage the panel opens narrow next time.
  }
}

/**
 * The assistant's side panel, open from any screen but Inicio (which shows the
 * conversation itself): the same conversation, narrow or wide for tables and
 * charts.
 */
export function AssistantPanel({
  open,
  onOpenChange,
  assistant,
  plan,
  route,
  screen,
  record,
  draft,
  onDraftChange,
}: AssistantPanelProps) {
  // The width the person chose last time (the panel only renders in the browser, once opened).
  const [expanded, setExpanded] = useState(readExpanded)
  const toggleExpanded = () => {
    setExpanded(current => {
      writeExpanded(!current)
      return !current
    })
  }

  const { surfaceRef, close } = useSharedDialog(open, () => onOpenChange(false), { backTo: shownAssistantLauncher })

  return (
    <Sheet open={open} onOpenChange={next => (next ? onOpenChange(true) : close())}>
      <SheetContent
        ref={surfaceRef}
        data-shared-surface="panel"
        side="right"
        className={cn(
          'gap-0 overflow-hidden border-l border-line-2 bg-background p-0 transition-[max-width] duration-300 ease-out data-[side=right]:w-full',
          expanded ? 'data-[side=right]:sm:max-w-[min(860px,94vw)]' : 'data-[side=right]:sm:max-w-[468px]',
        )}
        onOpenAutoFocus={event => event.preventDefault()}
      >
        <AssistantConversation
          variant="panel"
          assistant={assistant}
          plan={plan}
          route={route}
          screen={screen}
          record={record}
          active={open}
          onNavigate={close}
          draft={draft}
          onDraftChange={onDraftChange}
          expanded={expanded}
          onToggleExpanded={toggleExpanded}
        />
      </SheetContent>
    </Sheet>
  )
}
