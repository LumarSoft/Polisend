'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import type { AssistantOpenRecord } from '@/types/api/assistant'
import { useAssistant, type AssistantState } from '../hooks/use-assistant'
import { usePlanFeature } from '../hooks/use-billing'
import { AssistantPanel } from '../components/assistant-panel'

interface AssistantPanelContext {
  open: boolean
  setOpen: (open: boolean) => void
  /** False when no plan has the assistant, for the Developer, and for an Owner without a principal: no button at all. */
  available: boolean
  /** An answer is being written. */
  busy: boolean
  /** An answer finished while the panel was closed, and nobody opened it since. */
  unread: boolean
  /** Opens the panel and asks this question (a section's "ask the assistant" button). */
  ask: (question: string) => void
  /** A sheet with a record is open over the screen: the round button goes above it, the record is its subject. */
  overSheet: boolean
  /** What is open on the screen (a client's file, a chat): the subject of a question, here or to support. */
  record?: AssistantOpenRecord
  /** The conversation is on the screen itself (Inicio): the buttons write there instead of opening the side panel. */
  inline: boolean
}

/** What a conversation on the screen itself needs: the same conversation the side panel has. */
interface AssistantChatContext {
  assistant: AssistantState
  plan: ReturnType<typeof usePlanFeature>
  route: string
  screen: string
  record?: AssistantOpenRecord
  /** The question being written: the same in the side panel and on the screen. */
  draft: string
  setDraft: (draft: string) => void
  /** Puts the conversation on the screen (`focus` brings its box into view); the returned function takes it back. */
  registerInline: (focus: () => void) => () => void
}

const Context = createContext<AssistantPanelContext>({
  open: false,
  setOpen: () => undefined,
  available: false,
  busy: false,
  unread: false,
  ask: () => undefined,
  overSheet: false,
  inline: false,
})

const ChatContext = createContext<AssistantChatContext | null>(null)

/** A sheet tells the assistant it is open; the returned function takes it back. */
type OpenRecordRegistry = (record: AssistantOpenRecord, overlay: boolean) => () => void

const RecordRegistry = createContext<OpenRecordRegistry>(() => () => undefined)

/**
 * The record a sheet shows (a client's file, a claim, a request, a number, a
 * chat), for the assistant to know what "este cliente" or "esto" is. Called
 * inside the sheet, so every screen that opens it tells it; the last one opened
 * counts, and closing it gives the place back to the one under it. `overlay`
 * says it covers the screen (a sheet or a dialog), so the round button rises
 * above it; the chat picked in Whatsapp is a record but no overlay.
 */
export function useAssistantRecord(record: AssistantOpenRecord | null, { overlay = true } = {}): void {
  const register = useContext(RecordRegistry)
  const kind = record?.kind
  const id = record?.id
  useEffect(() => {
    if (!kind || !id) return
    return register({ kind, id }, overlay)
  }, [register, kind, id, overlay])
}

interface AssistantProviderProps {
  /** Off for the Developer (no cartera) and for an Owner without an active principal. */
  enabled: boolean
  /** The screen the person is on: sent with each question. */
  route: string
  screen: string
  children: ReactNode
}

/**
 * The AI assistant for the whole panel: one conversation that carries on
 * across sections (Whatsapp included), its side panel, and ⌘K / Ctrl+K to
 * open or close it from anywhere.
 */
export function AssistantProvider({ enabled, route, screen, children }: AssistantProviderProps) {
  const [panelOpen, setPanelOpen] = useState(false)
  // The question being written survives closing the panel and moving between it and Inicio.
  const [draft, setDraft] = useState('')
  // A conversation on the screen itself (Inicio): opening the assistant means its box, not the side panel.
  const inlineFocus = useRef<(() => void) | null>(null)
  const [inline, setInline] = useState(false)
  const registerInline = useCallback((focus: () => void) => {
    inlineFocus.current = focus
    setInline(true)
    setPanelOpen(false)
    return () => {
      if (inlineFocus.current === focus) inlineFocus.current = null
      setInline(false)
    }
  }, [])
  const open = panelOpen && !inline
  const setOpen = useCallback((next: boolean) => {
    if (next && inlineFocus.current) inlineFocus.current()
    else setPanelOpen(next)
  }, [])
  const plan = usePlanFeature('ai_assistant', enabled)
  const available = enabled && !plan.nowhere
  // Sheets open one over another: the top one is what the person is looking at.
  const [records, setRecords] = useState<Array<{ key: symbol; record: AssistantOpenRecord; overlay: boolean }>>([])
  const register = useCallback<OpenRecordRegistry>((record, overlay) => {
    const key = Symbol(record.kind)
    setRecords(current => [...current, { key, record, overlay }])
    return () => setRecords(current => current.filter(entry => entry.key !== key))
  }, [])
  const record = records.at(-1)?.record
  const overSheet = records.some(entry => entry.overlay)
  const page = useMemo(() => ({ route, screen, ...(record ? { record } : {}) }), [route, screen, record])
  const assistant = useAssistant(page, available)

  useEffect(() => {
    if (!available) return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (inlineFocus.current) inlineFocus.current()
        else setPanelOpen(current => !current)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [available])

  // An answer that ends with the panel closed leaves a dot on the buttons and says so once.
  // Worked out while rendering (React's way to follow a value), the toast after.
  const [unread, setUnread] = useState(false)
  const [wasStreaming, setWasStreaming] = useState(assistant.streaming)
  if (wasStreaming !== assistant.streaming) {
    setWasStreaming(assistant.streaming)
    if (wasStreaming && !open && !inline) setUnread(true)
  }
  if ((open || inline) && unread) setUnread(false)
  useEffect(() => {
    if (unread) toast('El asistente terminó de responder', { action: { label: 'Ver', onClick: () => setOpen(true) } })
  }, [unread, setOpen])

  const { streaming, send } = assistant
  const ask = useCallback(
    (question: string) => {
      setOpen(true)
      if (!streaming) void send(question)
    },
    [streaming, send, setOpen],
  )

  const value = useMemo(
    () => ({ open, setOpen, available, busy: streaming, unread, ask, overSheet, record, inline }),
    [open, setOpen, available, streaming, unread, ask, overSheet, record, inline],
  )
  const chat = useMemo(
    () => (available ? { assistant, plan, route, screen, record, draft, setDraft, registerInline } : null),
    [available, assistant, plan, route, screen, record, draft, registerInline],
  )

  return (
    <Context.Provider value={value}>
      <ChatContext.Provider value={chat}>
        <RecordRegistry.Provider value={register}>{children}</RecordRegistry.Provider>
      </ChatContext.Provider>
      {available && (
        <AssistantPanel
          open={open}
          onOpenChange={setOpen}
          assistant={assistant}
          plan={plan}
          route={route}
          screen={screen}
          record={record}
          draft={draft}
          onDraftChange={setDraft}
        />
      )}
    </Context.Provider>
  )
}

export function useAssistantPanel(): AssistantPanelContext {
  return useContext(Context)
}

/** The conversation itself, for a screen that shows it (Inicio); null where there is no assistant. */
export function useAssistantChat(): AssistantChatContext | null {
  return useContext(ChatContext)
}
