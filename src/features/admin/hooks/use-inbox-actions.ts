import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { inboxService } from '@/services/inbox.service'
import { PANEL_IDENTITY_CHANGED, panelIdentityFor, ApiError } from '@/lib/api-client'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import { useAuth } from '../context/auth-context'
import { useProfile } from './use-profile'
import type { InboxConversation, InboxMessage, UpdateInboxContactRequest } from '@/types/api/inbox'
import { inOrder } from '../lib/in-order'
import { applyAttendChange, type AttendChange } from '../lib/inbox-attend'
import { contactDisplayName } from '../lib/inbox-contact'
import { sendFailure, type OutgoingMessage } from '../lib/inbox-outbox'
import { goToChat, isOpenChat } from '../lib/open-chat'
import { keepChange, SHOWN_AT_ONCE, withChanges } from '../lib/shown-at-once'

/** Taking a chat, writing in it and giving it back reach the API in the order they were done. */
const chatQueue = (conversationId: number) => `chat-${conversationId}`

export function useInboxActions(conversation: InboxConversation) {
  const { token } = useAuth()
  const { data: profile } = useProfile()
  const queryClient = useQueryClient()
  const router = useRouter()
  const { id } = conversation
  const contact = contactDisplayName(conversation)

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'inbox'] })
  }

  const attend = useMutation({
    ...SHOWN_AT_ONCE,
    mutationKey: MUTATION_KEYS.inboxAttend,
    mutationFn: ({ id, to, startedIn }: AttendChange) =>
      inOrder<unknown>(chatQueue(id), () => inboxService[to](id, token as string, startedIn)),
    onSuccess: (_result, change) =>
      keepChange<InboxConversation[]>(queryClient, QUERY_KEYS.lists.inbox, list =>
        withChanges(list, [change], applyAttendChange),
      ),
    onError: (error, { to, contact }) => {
      // Someone else took it first (409), or the Owner changed principal: both in words for the person.
      const explained = error instanceof ApiError && (error.status === 409 || error.code === PANEL_IDENTITY_CHANGED)
      const failed = to === 'takeover' ? 'No se pudo tomar el chat' : 'No se pudo devolver el chat al bot'
      toast.error(`${contact}: ${explained ? error.message : `${failed}. Probá de nuevo.`}`)
    },
    onSettled: invalidate,
  })

  const send = useMutation({
    ...SHOWN_AT_ONCE,
    mutationKey: MUTATION_KEYS.inboxSend(id),
    // One that failed waits in its chat until the person sends it again or discards it (useInboxOutbox).
    gcTime: Infinity,
    mutationFn: ({ conversationId, text, attachment, startedIn }: OutgoingMessage) =>
      inOrder(chatQueue(conversationId), () =>
        attachment
          ? inboxService.sendMedia(conversationId, attachment.file, text, token as string, startedIn)
          : inboxService.sendMessage(conversationId, text, token as string, startedIn),
      ),
    onSuccess: (saved, { conversationId }) =>
      keepChange<InboxMessage[]>(queryClient, QUERY_KEYS.inbox.messages(conversationId), messages =>
        messages.some(message => message.id === saved.id) ? messages : [...messages, saved],
      ),
    onError: (error, outgoing) => {
      const { conversationId } = outgoing
      if (isOpenChat(conversationId)) return
      toast.error(`${outgoing.contact}: ${sendFailure(error, outgoing)}`, {
        id: `unsent-${conversationId}`,
        duration: 15_000,
        // The chat is another panel's when the Owner left it.
        action: !(error instanceof ApiError && error.code === PANEL_IDENTITY_CHANGED) && {
          label: 'Ver chat',
          onClick: () => goToChat(conversationId, href => router.push(href)),
        },
      })
    },
    // Also after a failure: the message may have gone out and only its answer got lost.
    onSettled: invalidate,
  })

  const updateContact = useMutation({
    mutationFn: (data: UpdateInboxContactRequest) => inboxService.updateContact(id, data, token as string),
    onSuccess: invalidate,
  })

  const change = (to: AttendChange['to']) => {
    const by = profile ? { id: profile.id, email: profile.email } : null
    attend.mutate({ id, to, contact, by, startedIn: panelIdentityFor(token) })
  }

  return {
    takeover: () => change('takeover'),
    release: () => change('release'),
    /** Shows it in the chat right away (useInboxOutbox). `afterId`: see OutgoingMessage. */
    send: (text: string, file: File | null, afterId: number | null) =>
      send.mutate({
        conversationId: id,
        contact,
        text,
        attachment: file && { file, url: URL.createObjectURL(file) },
        afterId,
        startedIn: panelIdentityFor(token),
      }),
    updateContact,
  }
}
