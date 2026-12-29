'use client'

import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import type { SupportTopic } from '@/types/api/support-cases'
import { SupportChatPanel } from '../components/support-chat-panel'
import { useAddressRecord } from '../hooks/use-address'
import { useRisingCount } from '../hooks/use-rising-count'
import { useSupportUnread } from '../hooks/use-support-cases'
import { useSupportFiles } from '../hooks/use-support-files'
import type { PickedShare } from '../lib/support-cases'

/** What the panel shows: the person's cases (or the form, without any yet), a new one, or one of them. */
export type SupportView = { kind: 'home' } | { kind: 'new' } | { kind: 'case'; id: number }

/** The case being written: it survives closing the panel. */
export interface SupportDraft {
  topic: SupportTopic | null
  text: string
  shares: PickedShare[]
}

const EMPTY_DRAFT: SupportDraft = { topic: null, text: '', shares: [] }
const HOME: SupportView = { kind: 'home' }

interface SupportChat {
  /** For whoever works in an organization. The platform answers from Ayuda › Soporte instead. */
  available: boolean
  /** An answer waits to be read. */
  unread: boolean
  openHome: () => void
  openCase: (id: number) => void
  /** Starts a case already pointing at something: the menu of a chat. */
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

  const show = useCallback((next: SupportView) => {
    setView(next)
    setOpen(true)
  }, [])
  const openHome = useCallback(() => show(HOME), [show])
  const openCase = useCallback((id: number) => show({ kind: 'case', id }), [show])
  const askAbout = useCallback(
    (share: PickedShare, topic: SupportTopic) => {
      // What was already written stays: only what it is about changes.
      setDraft(current => ({ ...current, topic, shares: [share] }))
      show({ kind: 'new' })
    },
    [show],
  )

  useRisingCount(unreadCases?.count, () => {
    if (!open) toast('Soporte te respondió', { action: { label: 'Ver', onClick: openHome } })
  })

  const unread = (unreadCases?.count ?? 0) > 0
  const value = useMemo(
    () => ({ available: enabled, unread, openHome, openCase, askAbout }),
    [enabled, unread, openHome, openCase, askAbout],
  )

  return (
    <Context.Provider value={value}>
      {children}
      {enabled && (
        <>
          <Suspense fallback={null}>
            <SupportCaseLink onLink={openCase} />
          </Suspense>
          <SupportChatPanel
            open={open}
            onClose={() => setOpen(false)}
            view={view}
            onViewChange={setView}
            draft={draft}
            onDraftChange={changes => setDraft(current => ({ ...current, ...changes }))}
            files={files}
            onOpened={id => {
              setDraft(EMPTY_DRAFT)
              files.clear()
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
