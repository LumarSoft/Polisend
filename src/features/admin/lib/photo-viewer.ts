import type { MouseEvent } from 'react'
import { openShared } from './shared-element'

/** A photo already loaded somewhere on the screen, to be seen whole. */
export interface ViewedPhoto {
  src: string
  /** What it is: the thumbnail's alt text. */
  name: string
  width: number
  height: number
}

let photo: ViewedPhoto | null = null
const listeners = new Set<() => void>()

function set(next: ViewedPhoto | null) {
  photo = next
  for (const listener of listeners) listener()
}

/** The one photo open over the panel (`PhotoViewer`, in the shell), from whatever screen or dialog has it. */
export const photoViewer = {
  get: () => photo,
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  close: () => set(null),
}

/**
 * `onClick` of a link to a photo whose thumbnail has `data-shared="photo"`: it opens over the panel, growing out of the
 * thumbnail. It is still a link: with ctrl, ⌘ or the middle button it opens in another tab, and so does one that did
 * not load.
 */
export function viewPhoto(event: MouseEvent<HTMLAnchorElement>): void {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const link = event.currentTarget
  const thumbnail = link.querySelector<HTMLImageElement>('img[data-shared="photo"]')
  if (!thumbnail?.naturalWidth) return
  event.preventDefault()
  const { alt, naturalWidth, naturalHeight } = thumbnail
  openShared(link, () => set({ src: link.href, name: alt, width: naturalWidth, height: naturalHeight }))
}
