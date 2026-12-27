'use client'

import { useCallback, useSyncExternalStore, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { ExternalLink, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSharedDialog } from '../hooks/use-shared-dialog'
import { photoViewer } from '../lib/photo-viewer'

/** Mantine's dialogs under this one leave alone an Escape pressed on an element with it. */
const OWN_ESCAPE = { 'data-mantine-stop-propagation': 'true' }

const BUTTON =
  'flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none'

const stop = (event: Event) => event.stopPropagation()
const stopEscape = (event: KeyboardEvent) => {
  if (event.key === 'Escape') event.stopPropagation()
}

/**
 * A photo seen whole over the panel (`viewPhoto`). The browser's own modal dialog, not Mantine's: it opens over a claim,
 * over Whatsapp or over the assistant's side panel, and it stays on top of all of them with the focus inside.
 */
export function PhotoViewer() {
  const photo = useSyncExternalStore(photoViewer.subscribe, photoViewer.get, () => null)
  const { shared, surfaceRef, close } = useSharedDialog(photo !== null, photoViewer.close)

  const show = useCallback(
    (dialog: HTMLDialogElement | null) => {
      if (!dialog) return
      dialog.showModal()
      surfaceRef(dialog)
      // What is open underneath listens on the document for Escape and for clicks outside it, and would close too.
      window.addEventListener('keydown', stopEscape, true)
      dialog.addEventListener('pointerdown', stop)
      return () => {
        window.removeEventListener('keydown', stopEscape, true)
        dialog.removeEventListener('pointerdown', stop)
        surfaceRef(null)
        // Gives the focus back to the thumbnail.
        dialog.close()
      }
    },
    [surfaceRef],
  )

  if (!photo) return null
  const { src, name, width, height } = photo

  return createPortal(
    <dialog
      ref={show}
      {...OWN_ESCAPE}
      aria-label={name}
      onCancel={(event: SyntheticEvent) => {
        event.preventDefault()
        close()
      }}
      className={cn(
        'pointer-events-auto m-0 h-dvh max-h-none w-dvw max-w-none flex-col overflow-hidden bg-black/90 text-white backdrop:bg-transparent open:flex',
        !shared && 'animate-in fade-in-0 duration-200 motion-reduce:animate-none',
      )}
    >
      <header className="flex h-14 shrink-0 flex-row-reverse items-center gap-1 pr-2 pl-4">
        <button type="button" onClick={close} aria-label="Cerrar" {...OWN_ESCAPE} className={BUTTON}>
          <X className="size-5" />
        </button>
        <a href={src} target="_blank" rel="noopener noreferrer" {...OWN_ESCAPE} className={BUTTON}>
          <ExternalLink className="size-4" />
          <span className="max-sm:sr-only">Abrir en otra pestaña</span>
        </a>
        <span className="mr-auto min-w-0 truncate text-[13px] text-white/80">{name}</span>
      </header>
      {/* A click anywhere but on the photo closes it. */}
      <div
        onClick={event => event.target === event.currentTarget && close()}
        className="flex min-h-0 flex-1 items-center justify-center px-4 pb-[max(16px,env(safe-area-inset-bottom))]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed API link */}
        <img
          src={src}
          alt={name}
          data-shared="photo"
          // Its size before it is drawn, so the thumbnail has where to grow to.
          style={{
            aspectRatio: `${width} / ${height}`,
            width: `min(${width}px, 100%, (100dvh - 88px) * ${width / height})`,
          }}
          className="h-auto rounded-sm"
        />
      </div>
    </dialog>,
    document.body,
  )
}
