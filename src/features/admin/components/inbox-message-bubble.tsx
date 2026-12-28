'use client'

import { AlertTriangle, Check, CheckCheck, Clock, CornerUpLeft, FileText, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { InboxMessage } from '@/types/api/inbox'
import { adjuntoUrl } from '@/services/siniestros.service'
import {
  dayLabel,
  fileSize,
  isMediaPlaceholder,
  messageSender,
  messageTime,
  senderLabel,
  type MessageSender,
  splitReplyButtons,
} from '../lib/inbox-format'
import type { OutboxState } from '../lib/inbox-outbox'
import { viewPhoto } from '../lib/photo-viewer'
import { FadeImage } from './fade-image'
import { InboxAudio } from './inbox-audio'
import { InboxMessageText } from './inbox-message-text'

// The pieces of a WhatsApp-style thread, shared by the inbox and by the
// read-only chat a solicitud shows: bubbles, the sticky day label and notices.

/** "Cupon octubre.pdf" → "PDF". */
function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toUpperCase() : ''
}

// Sender name colours on outgoing bubbles, like participant names in a WhatsApp group.
const SENDER_COLOR: Record<MessageSender, string> = {
  customer: 'text-(--wa-green-dark)',
  bot: 'text-(--wa-author-assistant)',
  panel: 'text-(--wa-author-agent)',
  app: 'text-(--wa-author-agent)',
}

/**
 * What became of an outgoing message, as WhatsApp draws it next to the time:
 * a clock until the API takes it, one tick when Meta took it, two when the
 * phone got it, two blue when it was read, and a warning with the reason when
 * WhatsApp refused or could not deliver it. Nothing for incoming messages.
 */
function DeliveryTicks({ message, outbox }: { message: InboxMessage; outbox: OutboxState | null }) {
  if (message.role === 'user') return null
  // One that did not go out says so under its bubble.
  if (outbox?.failure) return null
  if (outbox) {
    return (
      <span className="ml-0.5 inline-flex items-center" title="Enviando" aria-label="Enviando">
        <Clock className="mx-0.5 size-3" />
      </span>
    )
  }
  if (message.failedAt) {
    return (
      <span
        className="ml-0.5 inline-flex items-center text-destructive"
        title={message.deliveryError ?? 'WhatsApp no entregó el mensaje.'}
        aria-label={`No se entregó: ${message.deliveryError ?? 'WhatsApp no entregó el mensaje.'}`}
      >
        <AlertTriangle className="size-3.5" />
      </span>
    )
  }
  if (message.readAt) {
    return (
      <span className="ml-0.5 inline-flex items-center text-(--wa-link)" title="Leído" aria-label="Leído">
        <CheckCheck className="size-4" />
      </span>
    )
  }
  if (message.deliveredAt) {
    return (
      <span className="ml-0.5 inline-flex items-center" title="Entregado" aria-label="Entregado">
        <CheckCheck className="size-4" />
      </span>
    )
  }
  return (
    <span className="ml-0.5 inline-flex items-center" title="Enviado, sin confirmar entrega" aria-label="Enviado">
      <Check className="size-4" />
    </span>
  )
}

/** The sticky "Hoy" / "Ayer" / date label above the first message of a day. */
export function DayDivider({ iso }: { iso: string }) {
  return (
    <div className="sticky top-2 z-[1] mb-1 mt-3 flex justify-center">
      <span className="rounded-[7.5px] bg-(--wa-surface) px-3 py-[5px] text-[12.5px] leading-[21px] text-(--wa-text-2) shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
        {dayLabel(iso)}
      </span>
    </div>
  )
}

function mediaUrl(media: NonNullable<InboxMessage['media']>): string {
  return adjuntoUrl({
    filename: media.originalName,
    originalName: media.originalName,
    url: media.url,
    mimeType: media.mimeType,
    size: media.size ?? 0,
  })
}

const OUTBOX_ACTION =
  'rounded-[6px] bg-(--wa-surface) px-2 py-0.5 font-medium hover:underline touch:h-[44px] touch:px-4'

/** The little notch on the first bubble of a group. */
function BubbleTail({ outgoing }: { outgoing: boolean }) {
  return (
    <svg
      viewBox="0 0 8 13"
      className={cn(
        'absolute top-0 h-[13px] w-2',
        outgoing ? '-right-2 text-(--wa-bubble-out)' : '-left-2 -scale-x-100 text-(--wa-bubble-in)',
      )}
      aria-hidden
    >
      <path d="M0 0h6.2C7.9 0 8.4 1.1 7.4 2.4L0 12.6z" fill="currentColor" />
    </svg>
  )
}

export function InboxMessageBubble({
  message,
  first,
  highlight,
  flash,
  outbox = null,
  onRetry,
  onDiscard,
}: {
  message: InboxMessage
  first: boolean
  highlight: string
  flash: boolean
  /** A message sent from here that the API has not confirmed. */
  outbox?: OutboxState | null
  /** Sends again one that did not go out; absent while this chat cannot be written in. */
  onRetry?: () => void
  onDiscard?: () => void
}) {
  const outgoing = message.role !== 'user'
  const isImage = message.media?.mimeType.startsWith('image/') ?? false
  const isAudio = message.media?.mimeType.startsWith('audio/') ?? false
  const isFile = message.media !== null && !isImage && !isAudio
  const caption = isMediaPlaceholder(message.content) ? '' : message.content
  const sender = messageSender(message)
  const { body, buttons } = sender === 'bot' ? splitReplyButtons(caption) : { body: caption, buttons: [] }
  const time = messageTime(message.createdAt)

  return (
    <div
      data-message-id={message.id}
      className={cn(
        '-mx-2 flex rounded-md px-2 transition-colors duration-700',
        outgoing ? 'justify-end' : 'justify-start',
        first ? 'mt-3' : 'mt-0.5',
        flash && 'bg-(--wa-green)/25',
      )}
    >
      <div className={cn('flex max-w-[min(65%,560px)] flex-col gap-0.5', isFile && 'min-w-[min(65%,250px)]')}>
        <div
          className={cn(
            'relative rounded-[7.5px] text-[14.2px] leading-[19px] text-(--wa-text) shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]',
            outgoing ? 'bg-(--wa-bubble-out)' : 'bg-(--wa-bubble-in)',
            first && (outgoing ? 'rounded-tr-none' : 'rounded-tl-none'),
            isImage ? 'p-[3px]' : 'px-[9px] pb-2 pt-1.5',
          )}
        >
          {first && <BubbleTail outgoing={outgoing} />}

          {first && outgoing && (
            <p className={cn('text-[12.8px] font-medium leading-[22px]', SENDER_COLOR[sender], isImage && 'px-1.5')}>
              {senderLabel(message)}
            </p>
          )}

          {isImage && message.media ? (
            <>
              <a
                href={mediaUrl(message.media)}
                target="_blank"
                rel="noreferrer"
                onClick={viewPhoto}
                className="relative block"
                title="Abrir imagen en tamaño completo"
              >
                <FadeImage
                  data-shared="photo"
                  src={mediaUrl(message.media)}
                  alt={
                    message.media.tipo
                      ? `Imagen: ${message.media.tipo.replaceAll('_', ' ')}`
                      : outgoing
                        ? 'Imagen enviada al cliente'
                        : 'Imagen enviada por el cliente'
                  }
                  className="max-h-[338px] w-auto max-w-[min(330px,100%)] rounded-[6px] object-cover"
                  loadingClassName="h-40 w-56"
                />
                {!caption && (
                  <span className="absolute inset-x-0 bottom-0 flex h-7 items-end justify-end rounded-b-[6px] bg-linear-to-t from-black/40 to-transparent px-2 pb-1 text-[11px] text-white">
                    {time}
                    <DeliveryTicks message={message} outbox={outbox} />
                  </span>
                )}
              </a>
              {caption && (
                <p className="relative px-1.5 pb-1.5 pt-1">
                  <InboxMessageText text={caption} highlight={highlight} />
                  <span className={cn('inline-block', outgoing ? 'w-16' : 'w-12')} />
                  <span className="absolute bottom-1 right-2 inline-flex items-center text-[11px] leading-[15px] text-(--wa-text-2)">
                    {time}
                    <DeliveryTicks message={message} outbox={outbox} />
                  </span>
                </p>
              )}
            </>
          ) : (
            <div className="relative">
              {isAudio && message.media ? (
                <InboxAudio src={mediaUrl(message.media)} transcript={caption} highlight={highlight} />
              ) : message.media ? (
                <>
                  <a
                    href={mediaUrl(message.media)}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir el archivo"
                    className="-mx-1 flex items-center gap-3 rounded-[6px] bg-(--wa-tint) px-3 py-2.5 hover:bg-(--wa-tint-strong)"
                  >
                    <FileText className="size-8 shrink-0 text-[#e2574c]" strokeWidth={1.5} />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px]">{message.media.originalName}</span>
                      <span className="block text-[12px] text-(--wa-text-2)">
                        {[fileExtension(message.media.originalName), fileSize(message.media.size)]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                  </a>
                  {caption && (
                    <span className="mt-1.5 block">
                      <InboxMessageText text={caption} highlight={highlight} />
                    </span>
                  )}
                </>
              ) : (
                <InboxMessageText text={body || message.content} highlight={highlight} />
              )}
              {/* Reserves room so the time never overlaps the last line, as in WhatsApp. */}
              <span className={cn('inline-block', outgoing ? 'w-16' : 'w-12')} />
              <span className="absolute -bottom-1 right-0 inline-flex items-center text-[11px] leading-[15px] text-(--wa-text-2)">
                {time}
                <DeliveryTicks message={message} outbox={outbox} />
              </span>
            </div>
          )}
        </div>
        {buttons.map(label => (
          <div
            key={label}
            className="flex items-center justify-center gap-1.5 rounded-[7.5px] bg-(--wa-bubble-out) px-3 py-2 text-[14px] text-(--wa-link) shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]"
          >
            <CornerUpLeft className="size-4 shrink-0" />
            {label}
          </div>
        ))}
        {outbox?.failure && (
          <div role="alert" className="flex flex-col items-end gap-0.5 pt-0.5 text-right text-[12.5px] leading-[18px]">
            <span className="flex items-start gap-1 rounded-[6px] bg-(--wa-surface) px-2 py-0.5 text-left text-destructive">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              {outbox.failure}
            </span>
            <span className="flex gap-1">
              {onRetry && (
                <button type="button" onClick={onRetry} className={cn(OUTBOX_ACTION, 'text-(--wa-green-dark)')}>
                  Reintentar
                </button>
              )}
              <button type="button" onClick={onDiscard} className={cn(OUTBOX_ACTION, 'text-(--wa-text-2)')}>
                Descartar
              </button>
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export function InboxNotice({ tone = 'info', children }: { tone?: 'info' | 'warning'; children: React.ReactNode }) {
  const Icon = tone === 'warning' ? AlertTriangle : Info
  return (
    <div className="my-3 flex justify-center">
      <div className="flex max-w-[min(85%,520px)] items-start gap-2 rounded-[7.5px] bg-(--wa-notice) px-3 py-[6px] text-center text-[12.5px] leading-[18px] text-(--wa-icon) shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
        <Icon className="mt-px size-3.5 shrink-0" />
        <span>{children}</span>
      </div>
    </div>
  )
}
