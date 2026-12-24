'use client'

import { AlertTriangle, Loader2 } from 'lucide-react'

interface Props {
  /** What could not be read: "los chats", "los mensajes". */
  subject: string
  /** There is an older copy on screen: the notice then says it may be out of date. */
  stale: boolean
  retrying: boolean
  onRetry: () => void
}

/**
 * The inbox could not be read. An empty list or an old copy must never pass for "nobody wrote": with nothing on screen
 * this says the load failed, and over a copy that it may be out of date. The polling keeps trying on its own; the
 * button is for whoever does not want to wait.
 */
export function InboxLoadError({ subject, stale, retrying, onRetry }: Props) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 border-b border-(--wa-line) bg-(--wa-notice) px-4 py-2.5 text-[13px] leading-[18px] text-(--wa-text)"
    >
      <AlertTriangle className="mt-px size-4 shrink-0 text-(--wa-icon)" />
      <p className="min-w-0 flex-1">
        {stale
          ? `No pudimos actualizar ${subject}: lo que ves puede estar desactualizado.`
          : `No pudimos cargar ${subject}. Revisá tu conexión.`}{' '}
        <span className="text-(--wa-text-2)">Seguimos intentando.</span>
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="inline-flex shrink-0 items-center gap-1 font-medium text-(--wa-green-dark) hover:underline disabled:opacity-60"
      >
        {retrying && <Loader2 className="size-3.5 animate-spin" />}
        Reintentar
      </button>
    </div>
  )
}
