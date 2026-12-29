'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  IdCard,
  Headset,
  Loader2,
  MoreVertical,
  Paperclip,
  Pencil,
  Search,
  SendHorizontal,
  Smile,
  UserCheck,
  UserX,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useInboxMessages } from '../hooks/use-inbox-messages'
import { useInboxActions } from '../hooks/use-inbox-actions'
import { useInboxOutbox } from '../hooks/use-inbox-outbox'
import { useRecordPrefetch } from '../hooks/use-record-prefetch'
import { useChatScroll } from '../hooks/use-chat-scroll'
import type { InboxConversation, InboxMessage, UpdateInboxContactRequest } from '@/types/api/inbox'
import { consultedClientLabel, contactDisplayName, formatPhone, hasContactName } from '../lib/inbox-contact'
import {
  firstUnreadId,
  isSameDay,
  messageSender,
  minutesAgo,
  OUTGOING_FILE_ACCEPT,
  outgoingFileProblem,
  recentAppReplyAt,
} from '../lib/inbox-format'
import { ApiError } from '@/lib/api-client'
import { Crossfade } from './crossfade'
import { InboxAttachmentPreview } from './inbox-attachment-preview'
import { InboxAvatar } from './inbox-avatar'
import { BlockedClaimBadge } from './blocked-claim-badge'
import { InboxContactDialog } from './inbox-contact-dialog'
import { DayDivider, InboxMessageBubble, InboxNotice } from './inbox-message-bubble'
import { InboxLoadError } from './inbox-load-error'
import { InboxSearchPanel } from './inbox-search-panel'
import { ChatStartDialog } from './chat-start-dialog'
import { useSupportChat } from '../context/support-chat-context'
import { CHAT_START_NEEDS_POLICY, useStartChat } from '../hooks/use-chat-start'

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000

const EMOJIS = [
  '😀',
  '😊',
  '🙂',
  '😉',
  '😅',
  '🙏',
  '👍',
  '👌',
  '👏',
  '🙌',
  '💪',
  '🤝',
  '😢',
  '😮',
  '🤔',
  '😬',
  '❤️',
  '✅',
  '❌',
  '⚠️',
  '📄',
  '📎',
  '📷',
  '🚗',
  '🏍️',
  '🏠',
  '🔧',
  '🚑',
  '📞',
  '💳',
  '📅',
  '⏰',
  '👋',
  '✨',
  '🎉',
  '📌',
]

/** One empty list for every render while the messages are not there yet. */
const EMPTY_MESSAGES: InboxMessage[] = []

interface Props {
  conversation: InboxConversation
  onOpenClient: (clientId: number) => void
  onBack: () => void
}

export function InboxThread({ conversation, onOpenClient, onBack }: Props) {
  const { data: loadedMessages, isLoading, isError, isFetching, refetch } = useInboxMessages(conversation.id)
  const messages = loadedMessages ?? EMPTY_MESSAGES
  const { takeover, release, send, updateContact } = useInboxActions(conversation)
  // The chat as shown: its messages and, at the end, the ones just sent.
  const { items, retry, discard } = useInboxOutbox(conversation.id, messages)
  const { containerProps, contentRef, anchorRef, atBottom, unseen, scrollToBottom, scrollToMessage } = useChatScroll(
    // The chat opens where it has to once its messages are here, whatever was written meanwhile.
    loadedMessages ? items.length : 0,
  )
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [flashId, setFlashId] = useState<number | null>(null)
  // Opening the chat marks it read, so keep the count it had when it was opened.
  const [unreadAtOpen] = useState(conversation.unreadCount)
  const unreadFromId = firstUnreadId(messages, unreadAtOpen)
  const [text, setText] = useState('')
  const [editingContact, setEditingContact] = useState(false)
  const [windowExpired, setWindowExpired] = useState(false)
  // The office wrote last, less than a day ago, and the client has not answered
  // since: another message to retake the chat would only repeat it.
  const [awaitingReply, setAwaitingReply] = useState(false)
  // Someone else is answering this chat from the number's own WhatsApp app ("hace 2 min"): on
  // 23/12/2026 two employees answered the same customer, one here and one from her phone.
  const [appReplyAgo, setAppReplyAgo] = useState<string | null>(null)
  const [resuming, setResuming] = useState(false)
  const resume = useStartChat()
  const prefetch = useRecordPrefetch()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [attachment, setAttachment] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)

  // Detect the 24-hour Meta window: free-text replies are only allowed within
  // 24 h of the last inbound user message, so a chat the client never wrote in
  // (a notice or a chat started from the panel) is closed too, as the API says.
  // The clock is read asynchronously (in a timer callback, not during render)
  // and re-checked every minute so the banner flips on its own if the window
  // expires while the chat is open.
  useEffect(() => {
    const check = () => {
      const now = Date.now()
      const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')
      const last = messages[messages.length - 1]
      setWindowExpired(
        !isLoading &&
          (lastUserMsg === undefined || now - new Date(lastUserMsg.createdAt).getTime() > TWENTY_FOUR_HOURS_MS),
      )
      setAwaitingReply(last?.role === 'agent' && now - new Date(last.createdAt).getTime() <= TWENTY_FOUR_HOURS_MS)
      const appReplyAt = recentAppReplyAt(messages, now)
      setAppReplyAgo(appReplyAt ? minutesAgo(appReplyAt, now) : null)
    }
    const first = setTimeout(check, 0)
    const interval = setInterval(check, 60_000)
    return () => {
      clearTimeout(first)
      clearInterval(interval)
    }
  }, [messages, isLoading])

  // Grow the box with its content up to six lines, like WhatsApp's composer.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [text])

  const humanAttention = conversation.botPaused || !!conversation.numberBotDisabled
  const hasClientMessage = messages.some(m => m.role === 'user')
  const canSend = humanAttention && !windowExpired

  /**
   * Sends the approved message to this chat, from its own number, naming its
   * client's newest policy. Only a chat with no client linked asks whose it is.
   */
  function resumeChat() {
    if (resume.isPending) return
    resume.mutate(
      { conversationId: conversation.id },
      {
        onSuccess: result => {
          if (result.sent) {
            toast.success('Mensaje enviado. Cuando el cliente responda, vas a poder escribirle libre.')
          } else {
            toast.info('El cliente escribió en las últimas 24 h: ya podés escribirle.')
          }
          scrollToBottom()
        },
        onError: error => {
          if (error instanceof ApiError && error.code === CHAT_START_NEEDS_POLICY) {
            setResuming(true)
            return
          }
          toast.error(
            error instanceof ApiError && (error.status < 500 || error.status === 502)
              ? error.message
              : 'No se pudo enviar el mensaje por WhatsApp. Probá de nuevo.',
          )
        },
      },
    )
  }

  const lastMessageId = loadedMessages ? (messages[messages.length - 1]?.id ?? 0) : null

  function handleSend() {
    const trimmed = text.trim()
    if (!trimmed || !canSend) return
    send(trimmed, null, lastMessageId)
    setText('')
    scrollToBottom()
    // Sent from the keyboard on the button, which goes off with nothing to send: the next one is written in the box.
    if (document.activeElement instanceof HTMLButtonElement) inputRef.current?.focus()
  }

  /** A search result: scroll to the message and flash it for a moment. */
  function jumpToMessage(messageId: number) {
    // Below 1440 px the panel covers part of the chat: close it to show the message.
    if (window.matchMedia('(max-width: 1439px)').matches) setSearching(false)
    scrollToMessage(messageId)
    setFlashId(messageId)
    setTimeout(() => setFlashId(current => (current === messageId ? null : current)), 1800)
  }

  /** A photo or PDF picked, pasted or dropped: checked, then shown for review. */
  function pickFile(file: File | undefined) {
    if (!file || !canSend) return
    const problem = outgoingFileProblem(file)
    if (problem) toast.error(problem)
    else setAttachment(file)
  }

  function sendAttachment(caption: string) {
    if (!attachment) return
    if (!canSend) {
      // The 24 h ran out, or the chat went back to the bot, with the photo open.
      toast.error('Ya no se puede escribir en este chat.')
      return
    }
    send(caption.trim(), attachment, lastMessageId)
    setAttachment(null)
    scrollToBottom()
    inputRef.current?.focus()
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const file = e.clipboardData.files[0]
    if (!file) return
    e.preventDefault()
    pickFile(file)
  }

  function insertEmoji(emoji: string) {
    const el = inputRef.current
    const start = el?.selectionStart ?? text.length
    const end = el?.selectionEnd ?? text.length
    setText(text.slice(0, start) + emoji + text.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + emoji.length, start + emoji.length)
    })
  }

  function handleSaveContact(data: UpdateInboxContactRequest) {
    updateContact.mutate(data, {
      onSuccess: () => {
        toast.success('Contacto actualizado')
        setEditingContact(false)
      },
      onError: () => toast.error('No se pudo actualizar el contacto'),
    })
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const support = useSupportChat()
  const client = conversation.client
  const contactName = contactDisplayName(conversation)
  const consulted = consultedClientLabel(conversation)
  const status = conversation.numberBotDisabled
    ? 'Bot apagado en este número'
    : conversation.botPaused
      ? `Atendido por ${conversation.assignedTo?.email ?? 'una persona'}`
      : 'Atiende el bot'
  const subtitle = [status, consulted, hasContactName(conversation) ? formatPhone(conversation.waId) : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="relative flex h-full">
      <div
        className="relative flex min-w-0 flex-1 flex-col"
        onDragOver={e => {
          if (!canSend || !e.dataTransfer.types.includes('Files')) return
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={e => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={e => {
          if (!canSend) return
          e.preventDefault()
          setDragging(false)
          pickFile(e.dataTransfer.files[0])
        }}
      >
        {/* Header */}
        <header className="z-10 flex h-[59px] shrink-0 items-center gap-1 border-l border-(--wa-line) bg-(--wa-panel) px-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a los chats"
            className="-ml-2 mr-1 rounded-full p-1.5 text-(--wa-icon) md:hidden"
          >
            <ArrowLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => (client ? onOpenClient(client.id) : setEditingContact(true))}
            {...(client && prefetch.client(client.id))}
            title={client ? 'Ver ficha del asegurado' : 'Editar contacto'}
            className="flex min-w-0 flex-1 items-center gap-[15px] text-left"
          >
            <InboxAvatar className="size-10" />
            <span className="min-w-0">
              <span className="block truncate text-[16px] leading-[21px] text-(--wa-text)">{contactName}</span>
              <span className="block truncate text-[13px] leading-5 text-(--wa-text-2)">{subtitle}</span>
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-2.5 pl-2">
            {!conversation.botPaused && (
              <button
                type="button"
                data-help="chat-tomar"
                onClick={takeover}
                className="flex h-9 items-center gap-1.5 rounded-full bg-(--wa-green) px-4 text-[14px] font-medium text-(--wa-on-green) transition-colors hover:bg-(--wa-green-dark)"
              >
                <UserCheck className="size-4" />
                Tomar
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearching(open => !open)}
              aria-label="Buscar en la conversación"
              title="Buscar en la conversación"
              className={cn(
                'rounded-full p-2 text-(--wa-icon) hover:bg-(--wa-tint)',
                searching && 'bg-(--wa-tint-strong)',
              )}
            >
              <Search className="size-5" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger
                data-help="chat-menu"
                aria-label="Opciones del chat"
                className="rounded-full p-2 text-(--wa-icon) outline-none hover:bg-(--wa-tint) data-[state=open]:bg-(--wa-tint-strong)"
              >
                <MoreVertical className="size-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="wa w-auto min-w-52">
                {client && (
                  <DropdownMenuItem onSelect={() => onOpenClient(client.id)}>
                    <IdCard className="size-4" /> Ver ficha del asegurado
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setEditingContact(true)}>
                  <Pencil className="size-4" /> Editar contacto
                </DropdownMenuItem>
                {support.available && (
                  <DropdownMenuItem
                    data-help="chat-soporte"
                    onSelect={() =>
                      support.askAbout({ kind: 'CHAT', refId: conversation.id, label: contactName }, 'CHAT')
                    }
                  >
                    <Headset className="size-4" /> Pedir ayuda a soporte
                  </DropdownMenuItem>
                )}
                {conversation.botPaused && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem data-help="chat-devolver" onSelect={release}>
                      <UserX className="size-4" /> Devolver al bot
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {conversation.blockedClaim && (
          <div className="flex shrink-0 items-center gap-2 border-b border-l border-(--wa-line) bg-(--wa-panel) px-4 py-1.5">
            <BlockedClaimBadge reason={conversation.blockedClaim} />
            <span className="min-w-0 truncate text-[12.5px] text-(--wa-text-2)">
              El bot no tomó la denuncia: revisá el caso con el cliente.
            </span>
          </div>
        )}

        {isError && (
          <InboxLoadError
            subject="los mensajes"
            stale={loadedMessages !== undefined}
            retrying={isFetching}
            onRetry={() => void refetch()}
          />
        )}

        {/* Messages */}
        <div className="wa-wallpaper relative min-h-0 flex-1">
          <div {...containerProps} className="h-full overflow-y-auto">
            <div ref={contentRef} className="flex flex-col px-[5%] pb-3 pt-2 lg:px-[7%]">
              {/* Only the first load fades: a poll or a new message is not a swap. */}
              <Crossfade swapKey={loadedMessages ? 'messages' : 'waiting'}>
                <div className="flex flex-col">
                  {isLoading && (
                    <div className="flex justify-center py-8">
                      <Loader2 className="size-5 animate-spin text-(--wa-icon)" />
                    </div>
                  )}
                  {!isLoading && !isError && items.length === 0 && (
                    <InboxNotice>Todavía no hay mensajes en esta conversación.</InboxNotice>
                  )}
                  {items.map(({ key, message: msg, outbox }, i) => {
                    const prev = items[i - 1]?.message
                    // One that did not go out stays at the end: yesterday's is not a new day under today's.
                    const newDay =
                      !prev || (!isSameDay(prev.createdAt, msg.createdAt) && prev.createdAt < msg.createdAt)
                    const unreadStart = msg.id === unreadFromId
                    const first = newDay || unreadStart || messageSender(prev) !== messageSender(msg)
                    return (
                      <Fragment key={key}>
                        {newDay && <DayDivider iso={msg.createdAt} />}
                        {unreadStart && (
                          <div ref={anchorRef} className="mt-3 flex justify-center bg-(--wa-band) py-1.5">
                            <span className="rounded-full bg-(--wa-surface) px-3 py-1 text-[12.5px] text-(--wa-text-2) shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
                              {unreadAtOpen === 1 ? '1 mensaje no leído' : `${unreadAtOpen} mensajes no leídos`}
                            </span>
                          </div>
                        )}
                        <InboxMessageBubble
                          message={msg}
                          first={first}
                          highlight={searching || flashId !== null ? query : ''}
                          flash={msg.id === flashId}
                          outbox={outbox}
                          onRetry={outbox && canSend ? () => retry(outbox.mutationId) : undefined}
                          onDiscard={outbox ? () => discard(outbox.mutationId) : undefined}
                        />
                      </Fragment>
                    )
                  })}
                  {windowExpired && (
                    <InboxNotice tone="warning">
                      {awaitingReply ? (
                        'Esperando que el cliente responda. Cuando conteste, vas a poder escribirle libre.'
                      ) : (
                        <>
                          {hasClientMessage
                            ? 'El cliente no escribe hace más de 24 h. WhatsApp no permite enviarle un mensaje libre hasta que vuelva a escribir.'
                            : 'El cliente todavía no escribió en este chat. WhatsApp no permite enviarle un mensaje libre hasta que responda.'}{' '}
                          <button
                            type="button"
                            data-help="chat-retomar"
                            onClick={resumeChat}
                            disabled={resume.isPending}
                            className="inline-flex items-center gap-1 font-medium text-(--wa-green-dark) hover:underline disabled:opacity-60"
                          >
                            {resume.isPending && <Loader2 className="size-3.5 animate-spin" />}
                            Enviar mensaje para retomar
                          </button>
                        </>
                      )}
                    </InboxNotice>
                  )}
                </div>
              </Crossfade>
            </div>
          </div>

          {!atBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom()}
              aria-label="Ir al último mensaje"
              className="absolute bottom-4 right-5 flex size-[42px] items-center justify-center rounded-full bg-(--wa-surface) text-(--wa-icon) shadow-[0_1px_1px_rgba(11,20,26,0.06),0_2px_5px_rgba(11,20,26,0.2)]"
            >
              <ChevronDown className="size-6" />
              {unseen > 0 && (
                <span className="absolute -top-1.5 -left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-(--wa-unread) px-1 text-[11px] font-semibold text-(--wa-on-green)">
                  {unseen}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Composer */}
        {humanAttention ? (
          <footer className="shrink-0 bg-(--wa-panel) pb-[env(safe-area-inset-bottom)] has-[textarea:focus]:pb-0">
            {appReplyAgo && (
              <p
                role="status"
                data-help="chat-aviso-app"
                className="flex items-start justify-center gap-2 border-t border-(--wa-line) bg-(--wa-notice) px-5 py-2 text-[13px] leading-[18px] text-(--wa-text)"
              >
                <AlertTriangle className="mt-px size-4 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>
                  Alguien de la oficina está contestando este chat desde la app de WhatsApp. Su último mensaje fue{' '}
                  {appReplyAgo}: fijate antes de responder.
                </span>
              </p>
            )}
            {conversation.numberBotDisabled && (
              <p className="px-5 pt-2 text-center text-[12.5px] text-(--wa-text-2)">
                El bot está apagado en este número: podés responder sin tomar este chat.
              </p>
            )}
            <div className="flex min-h-[62px] items-end gap-2 px-4 py-[10px]">
              <DropdownMenu>
                <DropdownMenuTrigger
                  disabled={!canSend}
                  aria-label="Emojis"
                  className="mb-[3px] rounded-full p-1.5 text-(--wa-icon) outline-none hover:bg-(--wa-tint) disabled:opacity-40 data-[state=open]:bg-(--wa-tint-strong)"
                >
                  <Smile className="size-6" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side="top"
                  align="start"
                  className="w-auto p-2"
                  onCloseAutoFocus={e => e.preventDefault()}
                >
                  <div className="grid grid-cols-9 gap-0.5">
                    {EMOJIS.map(emoji => (
                      <DropdownMenuItem
                        key={emoji}
                        onSelect={() => insertEmoji(emoji)}
                        className="flex size-9 items-center justify-center p-0 text-[22px]"
                      >
                        {emoji}
                      </DropdownMenuItem>
                    ))}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={!canSend}
                aria-label="Adjuntar foto o PDF"
                title="Adjuntar foto o PDF"
                className="mb-[3px] rounded-full p-1.5 text-(--wa-icon) hover:bg-(--wa-tint) disabled:opacity-40"
              >
                <Paperclip className="size-6" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={OUTGOING_FILE_ACCEPT}
                className="hidden"
                onChange={e => {
                  pickFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <textarea
                ref={inputRef}
                data-help="chat-escribir"
                onPaste={handlePaste}
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={!canSend}
                placeholder={
                  windowExpired
                    ? hasClientMessage
                      ? 'No se puede escribir: pasaron más de 24 h'
                      : 'No se puede escribir hasta que el cliente responda'
                    : 'Escribí un mensaje'
                }
                rows={1}
                className="min-h-[42px] flex-1 resize-none rounded-lg bg-(--wa-surface) px-3 py-[10px] text-[15px] leading-[22px] text-(--wa-text) outline-none placeholder:text-(--wa-text-2) disabled:cursor-not-allowed disabled:opacity-60"
              />
              <button
                type="button"
                onClick={handleSend}
                // The focus stays in the box: on a phone, losing it closes the keyboard.
                onMouseDown={e => e.preventDefault()}
                disabled={!canSend || !text.trim()}
                aria-label="Enviar"
                className={cn(
                  'mb-px flex size-10 shrink-0 items-center justify-center rounded-full transition-colors',
                  text.trim() && canSend
                    ? 'bg-(--wa-green) text-(--wa-on-green) hover:bg-(--wa-green-dark)'
                    : 'text-(--wa-icon)',
                  'disabled:cursor-not-allowed',
                )}
              >
                <SendHorizontal className="size-5" />
              </button>
            </div>
          </footer>
        ) : (
          <footer className="flex min-h-[62px] shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-(--wa-panel) px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] text-center">
            <span className="text-[14px] text-(--wa-text-2)">El bot está atendiendo este chat.</span>
            <button
              type="button"
              data-help="chat-tomar"
              onClick={takeover}
              className="text-[14px] font-medium text-(--wa-green-dark) hover:underline"
            >
              Tomar la conversación para escribir
            </button>
          </footer>
        )}

        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-(--wa-panel)/90">
            <span className="rounded-xl border-2 border-dashed border-(--wa-green) px-8 py-6 text-[16px] text-(--wa-text)">
              Soltá la foto o el PDF para enviarlo
            </span>
          </div>
        )}

        {attachment && (
          <InboxAttachmentPreview
            key={`${attachment.name}-${attachment.lastModified}`}
            file={attachment}
            onCancel={() => setAttachment(null)}
            onSend={sendAttachment}
          />
        )}

        {resuming && (
          <ChatStartDialog
            conversation={conversation}
            onClose={() => setResuming(false)}
            onStarted={() => setResuming(false)}
          />
        )}

        {editingContact && (
          <InboxContactDialog
            conversation={conversation}
            saving={updateContact.isPending}
            onClose={() => setEditingContact(false)}
            onSave={handleSaveContact}
          />
        )}
      </div>

      {searching && (
        <InboxSearchPanel
          messages={messages}
          query={query}
          onQueryChange={setQuery}
          onSelect={jumpToMessage}
          onClose={() => setSearching(false)}
        />
      )}
    </div>
  )
}
