'use client'

import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { AlertCircle, ArrowUp, FileText, Loader2, Paperclip, Square, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PendingSupportFile, SupportFiles } from '../hooks/use-support-files'
import { fileSize } from '../lib/inbox-format'
import { MAX_SUPPORT_TEXT, SUPPORT_FILE_ACCEPT } from '../lib/support-cases'

function PendingFile({ item, onRemove }: { item: PendingSupportFile; onRemove: () => void }) {
  return (
    <div
      title={item.error ?? item.name}
      className={cn(
        'relative flex h-12 items-center gap-2 rounded-lg border bg-secondary/60 pr-8 text-[12px]',
        item.error ? 'border-red-300 pl-2.5 dark:border-red-900' : 'border-line-2',
        item.preview ? 'pl-1' : 'pl-2.5',
      )}
    >
      {item.preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file
        <img src={item.preview} alt="" className="size-10 rounded-md object-cover" />
      ) : item.error ? (
        <AlertCircle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
      ) : (
        <FileText className="size-4 shrink-0 text-ember-2" />
      )}
      <span className="flex max-w-[150px] min-w-0 flex-col">
        <span className="truncate font-medium text-ink">{item.name}</span>
        <span className={cn('truncate', item.error ? 'text-red-600 dark:text-red-400' : 'text-faint')}>
          {item.error ?? fileSize(item.file.size)}
        </span>
      </span>
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-1 right-1 grid size-6 place-items-center rounded-full text-faint hover:bg-background hover:text-ink"
      >
        <X className="size-3.5" />
        <span className="sr-only">Quitar {item.name}</span>
      </button>
    </div>
  )
}

interface SupportComposerProps {
  value: string
  onChange: (value: string) => void
  files: SupportFiles
  onSend: () => void
  sending: boolean
  placeholder: string
  /** The first message, which tells the problem: more room to write. */
  tall?: boolean
  maxLength?: number
  /** While the assistant writes, the button stops it instead of sending. */
  onStop?: () => void
  /** Says what sending does, when it is not one more message of a chat. */
  sendLabel?: string
  /** There is something to send even with nothing written. */
  optional?: boolean
}

/** The box to write in the support chat, or to answer from it: text, photos and PDFs, which also go in pasted or dropped. */
export function SupportComposer({
  value,
  onChange,
  files,
  onSend,
  sending,
  placeholder,
  tall,
  maxLength = MAX_SUPPORT_TEXT,
  onStop,
  sendLabel,
  optional = false,
}: SupportComposerProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const canSend = !sending && !onStop && (optional || value.trim() !== '' || files.ready.length > 0)

  // The box grows with the text, up to a limit.
  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 200)}px`
  }, [value])

  // Ready to type as soon as it shows; not with a finger, whose keyboard would cover what it opens on.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus()
  }, [])

  const send = () => {
    if (canSend) onSend()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    send()
  }

  // A screenshot copied to the clipboard goes in with Ctrl+V.
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = Array.from(event.clipboardData.files)
    if (pasted.length === 0) return
    event.preventDefault()
    files.add(pasted)
  }

  const onDragOver = (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragging(true)
  }
  const onDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
  }
  const onDrop = (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragging(false)
    files.add(Array.from(event.dataTransfer.files))
  }

  return (
    <form
      onSubmit={event => {
        event.preventDefault()
        send()
      }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="shrink-0 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]"
    >
      {files.pending.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pb-2">
          {files.pending.map(item => (
            <PendingFile key={item.key} item={item} onRemove={() => files.remove(item.key)} />
          ))}
        </div>
      )}
      <div
        className={cn(
          'rounded-xl border border-line-2 bg-card p-1.5 shadow-xs transition-[border-color,box-shadow] focus-within:border-ember-ring focus-within:shadow-[0_0_0_3px_var(--color-ember-soft)]',
          dragging && 'border-ember bg-ember-soft',
        )}
      >
        <textarea
          ref={inputRef}
          data-help="soporte-mensaje"
          value={value}
          onChange={event => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          rows={tall ? 3 : 1}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-label="Mensaje"
          className="max-h-[200px] min-h-[36px] w-full resize-none bg-transparent px-2 pt-1.5 pb-1 text-[14px] leading-relaxed text-ink placeholder:text-faint focus-visible:outline-none touch:text-[16px]"
        />
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={SUPPORT_FILE_ACCEPT}
            multiple
            hidden
            onChange={event => {
              files.add(Array.from(event.target.files ?? []))
              event.target.value = ''
            }}
          />
          <button
            type="button"
            data-help="soporte-adjuntar"
            onClick={() => fileRef.current?.click()}
            title="Adjuntar fotos o PDF (también podés pegar una captura)"
            className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] text-faint transition-colors hover:bg-secondary hover:text-ink-2 touch:h-[44px]"
          >
            <Paperclip className="size-4" />
            Adjuntar
          </button>
          {onStop ? (
            <button
              type="button"
              onClick={onStop}
              title="Detener la respuesta"
              className="ml-auto grid size-8 shrink-0 place-items-center rounded-full bg-ink text-background transition-opacity hover:opacity-85 touch:size-[44px]"
            >
              <Square className="size-3 fill-current" />
              <span className="sr-only">Detener la respuesta</span>
            </button>
          ) : (
            <button
              type="submit"
              data-help="soporte-enviar"
              disabled={!canSend}
              title={sendLabel ?? 'Enviar (Enter)'}
              className={cn(
                'ml-auto flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-ember text-[13px] font-medium text-on-ember transition-opacity hover:opacity-90 disabled:bg-secondary disabled:text-faint touch:h-[44px]',
                sendLabel ? 'px-3.5' : 'w-8 touch:w-[44px]',
              )}
            >
              {sendLabel ?? <span className="sr-only">Enviar</span>}
              {sending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
