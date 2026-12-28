import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { InboxConversation } from '@/types/api/inbox'
import { contactDisplayName } from '../lib/inbox-contact'
import { goToChat, isOpenChat } from '../lib/open-chat'

/**
 * Tells whoever took a chat in the panel that someone else has just answered it from the number's
 * own WhatsApp app, wherever in the panel they are: the two do not see each other typing, and
 * the customer gets both answers.
 *
 * The first response only sets a baseline, as the message chime does, so opening the panel never
 * repeats a notice for a reply that was already there.
 */
export function useAppReplyNotice(conversations: InboxConversation[] | undefined, userId: number | undefined) {
  const router = useRouter()
  const previousRef = useRef<Map<number, number> | null>(null)

  useEffect(() => {
    if (!conversations || userId === undefined) return

    const current = new Map<number, number>()
    for (const conversation of conversations) {
      current.set(conversation.id, conversation.lastAppReplyAt ? new Date(conversation.lastAppReplyAt).getTime() : 0)
    }
    const previous = previousRef.current
    previousRef.current = current
    if (!previous) return

    for (const conversation of conversations) {
      const repliedAt = current.get(conversation.id) ?? 0
      const before = previous.get(conversation.id)
      // A chat that was not in the last response has no "before" to compare with: it is the baseline.
      if (before === undefined || repliedAt <= before) continue
      if (conversation.assignedToUserId !== userId || isOpenChat(conversation.id)) continue

      toast.warning(`${contactDisplayName(conversation)}: alguien contestó desde la app de WhatsApp`, {
        // One notice per chat: a second reply replaces it instead of piling up.
        id: `app-reply-${conversation.id}`,
        description: 'Vos tenés tomado este chat en el panel. Fijate antes de responder.',
        duration: 15_000,
        action: { label: 'Ver chat', onClick: () => goToChat(conversation.id, href => router.push(href)) },
      })
    }
  }, [conversations, userId, router])
}
