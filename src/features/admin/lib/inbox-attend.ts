import type { PanelIdentity } from '@/lib/api-client'
import type { InboxConversation } from '@/types/api/inbox'

/** Who answers a chat: a person takes it, or gives it back to the bot. */
export interface AttendChange {
  /** The chat's. */
  id: number
  to: 'takeover' | 'release'
  contact: string
  by: InboxConversation['assignedTo']
  /** Whose panel it was done in (see `startedIn` in api-client.ts). */
  startedIn: PanelIdentity
}

/** The chat as the API leaves it (takeover and release in the API's inbox.service.ts). */
export function applyAttendChange(conversation: InboxConversation, { to, by }: AttendChange): InboxConversation {
  return to === 'takeover'
    ? { ...conversation, botPaused: true, assignedTo: by, assignedToUserId: by?.id ?? null, status: 'pending' }
    : {
        ...conversation,
        botPaused: false,
        assignedTo: null,
        assignedToUserId: null,
        handedOverAt: null,
        status: 'open',
      }
}
