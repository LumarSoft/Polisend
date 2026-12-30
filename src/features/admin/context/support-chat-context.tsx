'use client'

import { createContext, Suspense, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { toast } from 'sonner'
import type { SupportTopic } from '@/types/api/support-cases'
import { SupportChatPanel } from '../components/support-chat-panel'
import { useAddressRecord } from '../hooks/use-address'
import { useRisingCount } from '../hooks/use-rising-count'
import { useSupportUnread } from '../hooks/use-support-cases'
import { useSupportConsultation } from '../hooks/use-support-consultation'
import { useSupportFiles } from '../hooks/use-support-files'
import { useTenantQueriesEnabled } from '../hooks/use-tenant-queries'
import { screenTitle } from '../lib/screen-titles'
import { shareAsRecord, type PickedShare } from '../lib/support-cases'
import { useAssistantPanel } from './assistant-context'

/**
 * What the panel shows: the person's consultations and cases (or straight the question, without any yet), the question
 * the assistant answers, the way on to the team, or a case with it.
 */
export type SupportView = { kind: 'home' } | { kind: 'ask' } | { kind: 'team' } | { kind: 'case'; id: number }

/** What is being written, to the assistant or to the team: it survives closing the panel. */
export interface SupportDraft {
  topic: SupportTopic | null
  text: string
  shares: PickedShare[]
}

const EMPTY_DRAFT: SupportDraft = { topic: null, text: '', shares: [] }
const HOME: SupportView = { kind: 'home' }
const ASK: SupportView = { kind: 'ask' }

interface SupportChat {
  /** For whoever works in an organization. The platform answers from Ayuda › Soporte instead. */
  available: boolean
  /** An answer waits to be read. */
  unread: boolean
  openHome: () => void
  openCase: (id: number) => void
  /** Starts a question already pointing at something: the menu of a chat. */
  askAbout: (share: PickedShare, topic: SupportTopic) => void
}

const Context = createContext<SupportChat>({
  available: false,
  unread: false,
  openHome: () => undefined,
  openCase: () => undefined,
  askAbout: () => undefined,
})

export const useSupportChat = (): SupportChat => useContext(Context)

/** `/admin?soporte=12`, the link of the e-mail that says there is an answer: opens that case over the screen. */
function SupportCaseLink({ onLink }: { onLink: (id: number) => void }) {
  const { id, close } = useAddressRecord('soporte')
  useEffect(() => {
    if (id === null) return
    onLink(id)
    close()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `close` is new on every render: once per link
  }, [id, onLink])
  return null
}

/**
 * The support chat of the whole panel: its side panel, the dot of its buttons, and what is being written. Not the Owner's
 * «Entrar a dar soporte» (support-context.tsx), which enters another person's panel.
 */
export function SupportChatProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<SupportView>(HOME)
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [replies, setReplies] = useState<Record<number, string>>({})
  const files = useSupportFiles()
  const { data: unreadCases } = useSupportUnread(enabled)
  const route = usePathname()
  const { record } = useAssistantPanel()
  const isOpen = useRef(open)
  useEffect(() => {
    isOpen.current = open
  }, [open])

  const about = draft.shares.at(0)
  const canAsk = useTenantQueriesEnabled() && enabled
  const consultation = useSupportConsultation({
    enabled: canAsk,
    // What the person pointed at, before what happens to be open behind.
    page: { route, screen: screenTitle(route), record: about ? shareAsRecord(about) : record },
    text: draft.text,
    onTextChange: text => setDraft(current => ({ ...current, text })),
    files,
    onTeam: () => setView({ kind: 'team' }),
    onAnswered: () => {
      if (isOpen.current) return
      toast('Hay novedades en tu consulta a Soporte', { action: { label: 'Ver', onClick: () => show(ASK) } })
    },
  })
  const { assistant } = consultation

  const show = (next: SupportView) => {
    setView(next)
    setOpen(true)
  }
  const reset = () => {
    setDraft(EMPTY_DRAFT)
    files.clear()
  }
  // An answer on its way is what they come back for.
  const openHome = () => show(assistant.streaming ? ASK : HOME)
  const openCase = (id: number) => show({ kind: 'case', id })
  /** Null for a new one. What was being written belongs to the one it was written in. */
  const openConsultation = (id: number | null) => {
    if (id !== assistant.conversationId) {
      consultation.show(id)
      reset()
    }
    show(ASK)
  }
  const askAbout = (share: PickedShare, topic: SupportTopic) => {
    // What was already written stays: only what it is about changes.
    setDraft(current => ({ ...current, topic, shares: [share] }))
    if (assistant.conversationId !== null) consultation.show(null)
    show(ASK)
  }

  useRisingCount(unreadCases?.count, () => {
    if (!open) toast('Soporte te respondió', { action: { label: 'Ver', onClick: openHome } })
  })

  // The buttons read this: the same functions while only what is written changes.
  const latest = useRef({ openHome, openCase, askAbout })
  useEffect(() => {
    latest.current = { openHome, openCase, askAbout }
  })
  const actions = useMemo(
    () => ({
      openHome: () => latest.current.openHome(),
      openCase: (id: number) => latest.current.openCase(id),
      askAbout: (share: PickedShare, topic: SupportTopic) => latest.current.askAbout(share, topic),
    }),
    [],
  )
  const unread = (unreadCases?.count ?? 0) > 0
  const value = useMemo(() => ({ available: enabled, unread, ...actions }), [enabled, unread, actions])

  return (
    <Context.Provider value={value}>
      {children}
      {enabled && (
        <>
          <Suspense fallback={null}>
            <SupportCaseLink onLink={actions.openCase} />
          </Suspense>
          <SupportChatPanel
            open={open}
            onClose={() => setOpen(false)}
            view={view}
            onViewChange={setView}
            consultation={canAsk ? consultation : null}
            onConsultation={openConsultation}
            draft={draft}
            onDraftChange={changes => setDraft(current => ({ ...current, ...changes }))}
            files={files}
            onOpened={id => {
              consultation.show(null)
              reset()
              setView({ kind: 'case', id })
            }}
            replyTo={id => replies[id] ?? ''}
            onReplyChange={(id, text) => setReplies(current => ({ ...current, [id]: text }))}
          />
        </>
      )}
    </Context.Provider>
  )
}
