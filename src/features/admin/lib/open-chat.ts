const INBOX_PATH = '/admin/inbox'

/** Link to the inbox with a conversation already open (used by Novedades and by notices about a chat). */
export function inboxConversationHref(conversationId: number): string {
  return `${INBOX_PATH}?conversation=${conversationId}`
}

/** The chat on screen right now: its thread already says what a notice about it would. */
export function isOpenChat(conversationId: number): boolean {
  return (
    window.location.pathname === INBOX_PATH &&
    new URLSearchParams(window.location.search).get('conversation') === String(conversationId)
  )
}

let switchChat: ((conversationId: number) => void) | null = null

/** Whatsapp while it is on screen: it switches chats by itself, without a navigation. Returns how to stop. */
export function onGoToChat(open: (conversationId: number) => void): () => void {
  switchChat = open
  return () => {
    if (switchChat === open) switchChat = null
  }
}

/** «Ver chat» of a notice, from any screen; `navigate` is the router's push. */
export function goToChat(conversationId: number, navigate: (href: string) => void): void {
  if (switchChat) switchChat(conversationId)
  else navigate(inboxConversationHref(conversationId))
}
