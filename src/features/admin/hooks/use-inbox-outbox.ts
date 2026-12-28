import { useEffect } from 'react'
import { useMutationState, useQueryClient, type Mutation, type QueryClient } from '@tanstack/react-query'
import { MUTATION_KEYS } from '@/lib/query-keys'
import type { InboxMessage } from '@/types/api/inbox'
import { buildThread, type OutboxEntry, type OutgoingMessage } from '../lib/inbox-outbox'
import { resend } from '../lib/shown-at-once'

function outgoingOf(mutation: Mutation): OutgoingMessage {
  return mutation.state.variables as OutgoingMessage
}

function toEntry(mutation: Mutation): OutboxEntry {
  return {
    mutationId: mutation.mutationId,
    status: mutation.state.status,
    sentAt: mutation.state.submittedAt,
    outgoing: outgoingOf(mutation),
    error: mutation.state.error,
    saved: mutation.state.data as InboxMessage | undefined,
  }
}

/** Forgets some of a chat's sends, and their files with them. */
function forget(client: QueryClient, conversationId: number, which: (mutation: Mutation) => boolean) {
  const cache = client.getMutationCache()
  for (const mutation of cache.findAll({ mutationKey: MUTATION_KEYS.inboxSend(conversationId), predicate: which })) {
    const { attachment } = outgoingOf(mutation)
    if (attachment) URL.revokeObjectURL(attachment.url)
    cache.remove(mutation)
  }
}

/** A chat with what was sent from here and has not come back from the API yet, and what to do with one that failed. */
export function useInboxOutbox(conversationId: number, messages: InboxMessage[]) {
  const queryClient = useQueryClient()
  const entries = useMutationState({
    filters: { mutationKey: MUTATION_KEYS.inboxSend(conversationId) },
    select: toEntry,
  })
  const { items, arrived } = buildThread(messages, entries)

  useEffect(() => {
    if (arrived.length > 0) forget(queryClient, conversationId, mutation => arrived.includes(mutation.mutationId))
  })

  // Those that went out are kept only while their chat is open, so their bubbles do not start over.
  useEffect(
    () => () => forget(queryClient, conversationId, mutation => mutation.state.status === 'success'),
    [queryClient, conversationId],
  )

  return {
    items,
    retry: (mutationId: number) => {
      const failed = queryClient
        .getMutationCache()
        .find({ mutationKey: MUTATION_KEYS.inboxSend(conversationId), predicate: m => m.mutationId === mutationId })
      if (failed) resend(queryClient, failed)
    },
    discard: (mutationId: number) =>
      forget(queryClient, conversationId, mutation => mutation.mutationId === mutationId),
  }
}

/** The chats with a message that did not go out, to mark them in the list. */
export function useUnsentChats(): Set<number> {
  const ids = useMutationState({
    filters: { mutationKey: MUTATION_KEYS.inboxSendAll, status: 'error' },
    select: mutation => outgoingOf(mutation).conversationId,
  })
  return new Set(ids)
}
