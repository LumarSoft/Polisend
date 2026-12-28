import { PANEL_IDENTITY_CHANGED, ApiError, type PanelIdentity } from '@/lib/api-client'
import type { InboxMessage } from '@/types/api/inbox'

/** What someone wrote in a chat, on its way to the API. */
export interface OutgoingMessage {
  conversationId: number
  /** Whose chat it is, to name it if it fails with another one open. */
  contact: string
  /** The message, or the caption of the file (it may be empty). */
  text: string
  /** `url` is local, to show the photo before the API has it. */
  attachment: { file: File; url: string } | null
  /** The newest message the chat had when this one was sent, or null if it had not loaded yet. */
  afterId: number | null
  /** Whose panel it was written in (see `startedIn` in api-client.ts): it waits for the ones before it. */
  startedIn: PanelIdentity
}

/** One send, as the mutation cache keeps it. */
export interface OutboxEntry {
  mutationId: number
  status: 'pending' | 'success' | 'error' | 'idle'
  sentAt: number
  outgoing: OutgoingMessage
  error: Error | null
  /** The message as the API stored it, once it answers. */
  saved: InboxMessage | undefined
}

/** Where a message still in the outbox is. */
export interface OutboxState {
  mutationId: number
  /** Why it did not go out; null while it is on its way. */
  failure: string | null
}

export interface ThreadItem {
  /** The same from the moment it is sent, so the bubble does not start over when the API's copy arrives. */
  key: string
  message: InboxMessage
  /** Only while the API has not confirmed it. */
  outbox: OutboxState | null
}

/** What the API stores for it (a file without a caption gets a placeholder, see sendMedia in the API). */
function storedText({ text, attachment }: OutgoingMessage): string {
  if (text || !attachment) return text
  return attachment.file.type.startsWith('image/') ? '[foto]' : `[documento ${attachment.file.name}]`
}

/** Whether a message of the chat is this one, which arrived although its answer has not (or got lost). */
function isCopy(message: InboxMessage, outgoing: OutgoingMessage): boolean {
  return (
    message.role === 'agent' &&
    outgoing.afterId !== null &&
    message.id > outgoing.afterId &&
    message.content === storedText(outgoing) &&
    (message.media !== null) === (outgoing.attachment !== null)
  )
}

function localMessage({ mutationId, sentAt, outgoing }: OutboxEntry): InboxMessage {
  const { attachment } = outgoing
  return {
    // Never an id of the API's.
    id: -mutationId,
    role: 'agent',
    content: storedText(outgoing),
    createdAt: new Date(sentAt).toISOString(),
    deliveredAt: null,
    readAt: null,
    failedAt: null,
    deliveryError: null,
    media: attachment && {
      url: attachment.url,
      mimeType: attachment.file.type,
      originalName: attachment.file.name,
      size: attachment.file.size,
      tipo: null,
    },
  }
}

/**
 * The chat with what was sent from this browser and the API has not brought back yet, at the end. `arrived` are the
 * sends that failed here but did reach the chat (the answer got lost on the way): sending them again would repeat them.
 */
export function buildThread(
  messages: InboxMessage[],
  entries: OutboxEntry[],
): { items: ThreadItem[]; arrived: number[] } {
  const keyOf = (mutationId: number) => `sent-${mutationId}`
  // The API's copy of each send. Each copy is of one send only: two equal messages in a row are two.
  const copies = new Map<number, number>()
  for (const { saved, mutationId } of entries) if (saved) copies.set(saved.id, mutationId)

  const waiting: ThreadItem[] = []
  const arrived: number[] = []
  for (const entry of entries) {
    const key = keyOf(entry.mutationId)
    if (entry.saved) {
      const { saved } = entry
      // Answered, and the chat on screen is from just before: it stays until the next one brings it.
      if (!messages.some(message => message.id >= saved.id)) waiting.push({ key, message: saved, outbox: null })
      continue
    }
    const copy = messages.find(message => !copies.has(message.id) && isCopy(message, entry.outgoing))
    if (copy) {
      copies.set(copy.id, entry.mutationId)
      if (entry.status === 'error') arrived.push(entry.mutationId)
      continue
    }
    const failure = entry.status === 'error' ? sendFailure(entry.error, entry.outgoing) : null
    waiting.push({ key, message: localMessage(entry), outbox: { mutationId: entry.mutationId, failure } })
  }

  const items = messages.map(message => {
    const sentAs = copies.get(message.id)
    return { key: sentAs === undefined ? String(message.id) : keyOf(sentAs), message, outbox: null }
  })
  return { items: [...items, ...waiting], arrived }
}

/**
 * Why a message did not go out. The API explains a disconnected number (409) and a send WhatsApp rejected (502) in the
 * agent's words, and the panel a change of principal; anything else gets the general one.
 */
export function sendFailure(error: Error | null, { attachment }: OutgoingMessage): string {
  if (error instanceof ApiError) {
    if (attachment && error.status === 413) return 'El archivo supera los 16 MB.'
    // Someone gave the chat back to the bot meanwhile, or it could not be taken.
    if (error.status === 403) return 'No se envió porque el chat no está tomado.'
    if (error.status === 409 || error.status === 502 || error.code === PANEL_IDENTITY_CHANGED) return error.message
  }
  return `No se pudo enviar el ${attachment ? 'archivo' : 'mensaje'} por WhatsApp.`
}
