import type { BlockedClaimReason } from './novedades'

export interface InboxConversation {
  id: number
  waId: string
  status: 'open' | 'pending' | 'closed'
  botPaused: boolean
  /** True when the bot is switched off on the number this chat came through (absent on older APIs). */
  numberBotDisabled?: boolean
  assignedToUserId: number | null
  assignedTo: { id: number; email: string } | null
  handedOverAt: string | null
  lastMessageAt: string | null
  lastInboundMessageAt?: string | null
  /**
   * Latest message an employee sent from the number's own WhatsApp app after the chat was taken in
   * the panel (absent on older APIs, null when there is none or nobody took it).
   */
  lastAppReplyAt?: string | null
  unreadCount: number
  lastReadAt: string | null
  customerMessageCount: number
  sessionStartedAt: string | null
  phoneNumberId: string | null
  /** Who writes from this number: name set by hand, else address-book name, else WhatsApp profile name. */
  contactName?: string | null
  /** Name an advisor set by hand (null = automatic). */
  contactNameManual?: string | null
  /** Last insured the writer identified with — not necessarily the writer. */
  client: { id: number; firstName: string; lastName: string; dni: string } | null
  /** True when the linked client's stored phone is this WhatsApp number (absent on older APIs). */
  clientIsContact?: boolean
  /** Latest message of any role, for the list preview (absent on older APIs, null for an empty chat). */
  lastMessage?: InboxLastMessage | null
  /** The open request of this chat is a claim the bot refused to file (absent on older APIs). */
  blockedClaim?: BlockedClaimReason | null
}

export interface InboxLastMessage {
  role: InboxMessage['role']
  /** See InboxMessage.source (absent on older APIs). */
  source?: InboxMessage['source']
  /** One line, cut at 120 characters. */
  content: string
  mediaType: 'image' | 'audio' | 'file' | null
  createdAt: string
}

export interface UpdateInboxContactRequest {
  /** Empty or null goes back to the automatic name. */
  contactName?: string | null
  unlinkClient?: boolean
}

export interface InboxMessage {
  id: number
  role: 'user' | 'assistant' | 'agent'
  /**
   * Where an "assistant" message came from: the bot ("live"), an employee
   * writing in the number's own WhatsApp app ("app_echo"), or the history
   * imported when the number joined ("history").
   */
  source?: 'live' | 'app_echo' | 'history' | null
  content: string
  createdAt: string
  // Outgoing messages: what Meta reported after taking them (null until it does,
  // and for messages older than this tracking).
  deliveredAt: string | null
  readAt: string | null
  failedAt: string | null
  deliveryError: string | null
  media: {
    url: string
    mimeType: string
    originalName: string
    size: number | null
    tipo: string | null
  } | null
}
