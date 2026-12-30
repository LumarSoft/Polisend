import { useEffect, useRef, useState } from 'react'
import { MAX_SUPPORT_FILES, supportFileProblem } from '../lib/support-cases'

/** A file waiting to go with a message, or refused (`error`). */
export interface PendingSupportFile {
  key: string
  file: File
  name: string
  /** A local preview of a photo, until it is sent. */
  preview: string | null
  error: string | null
}

/** What browsers do not draw. */
const hasPreview = (file: File) => file.type.startsWith('image/') && file.type !== 'image/heic'

/** The photos and PDFs of the support message being written. They go with it: nothing is uploaded before. */
export function useSupportFiles() {
  const [pending, setPending] = useState<PendingSupportFile[]>([])
  const previews = useRef(new Set<string>())

  // The local previews go away with the box.
  useEffect(() => {
    const urls = previews.current
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [])

  const forget = (item: PendingSupportFile) => {
    if (!item.preview) return
    URL.revokeObjectURL(item.preview)
    previews.current.delete(item.preview)
  }

  const toPending = (files: File[], room: number) =>
    files.map((file): PendingSupportFile => {
      const error = supportFileProblem(file) ?? (room > 0 ? null : `Hasta ${MAX_SUPPORT_FILES} por mensaje.`)
      if (!error) room -= 1
      const preview = !error && hasPreview(file) ? URL.createObjectURL(file) : null
      if (preview) previews.current.add(preview)
      const name = file.name || (file.type === 'application/pdf' ? 'documento.pdf' : 'imagen')
      return { key: crypto.randomUUID(), file, name, preview, error }
    })

  const add = (files: File[]) => {
    const items = toPending(files, MAX_SUPPORT_FILES - pending.filter(item => !item.error).length)
    setPending(current => [...current, ...items])
  }

  const remove = (key: string) => {
    const item = pending.find(candidate => candidate.key === key)
    if (item) forget(item)
    setPending(current => current.filter(candidate => candidate.key !== key))
  }

  const clear = () => {
    pending.forEach(forget)
    setPending([])
  }

  /** Puts back in the box the ones of a message that did not go out. */
  const restore = (files: File[]) => setPending(toPending(files, MAX_SUPPORT_FILES))

  return { pending, ready: pending.flatMap(item => (item.error ? [] : [item.file])), add, remove, clear, restore }
}

export type SupportFiles = ReturnType<typeof useSupportFiles>
