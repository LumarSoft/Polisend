import { flushSync } from 'react-dom'

/**
 * Shared element: what a person touches travels to what it opens, and back when it closes (a client's initials to their
 * file, a thumbnail to the whole photo). The browser draws it over the page (view transitions), so nothing on the way
 * clips it. Rules in «Shared element» (panel.css); dialogs take part with `useSharedDialog`.
 *
 * Both sides mark the same thing with `data-shared`: `mark`, `name` or `photo`, each once in each side.
 */

/** On <html> while something travels. */
const MOVE_ATTRIBUTE = 'data-shared-move'
/** On the elements travelling right now: what gives each one its name in panel.css. */
const MOVING_ATTRIBUTE = 'data-shared-moving'

/** A dialog is on screen within a few milliseconds; past this it is not coming, and the page would stay still. */
const LANDING_TIMEOUT_MS = 120

/** Where something came out of, and what travelled from there: the same goes back. */
export interface SharedOrigin {
  element: Element
  parts: string[]
}

let current: ViewTransition | null = null
let origin: SharedOrigin | null = null
let onLanded: ((surface: Element) => void) | null = null

const isShown = (element: Element) => element.isConnected && element.getClientRects().length > 0

function canMove(): boolean {
  return (
    typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** The first one of each part inside `side`, itself included. */
function partsOf(side: Element): Map<string, Element> {
  const parts = new Map<string, Element>()
  for (const element of [side, ...side.querySelectorAll('[data-shared]')]) {
    const part = element.getAttribute('data-shared')
    if (part && !parts.has(part) && isShown(element)) parts.set(part, element)
  }
  return parts
}

function unmark(): void {
  document.querySelectorAll(`[${MOVING_ATTRIBUTE}]`).forEach(element => element.removeAttribute(MOVING_ATTRIBUTE))
}

/** Names what travels in this side: only the parts the other one has too (a claim has photos, its row does not). */
function mark(side: Element | null, parts: string[]): void {
  unmark()
  if (!side || !isShown(side)) return
  for (const [part, element] of partsOf(side)) {
    if (parts.includes(part)) element.setAttribute(MOVING_ATTRIBUTE, part)
  }
  // The dialog or side panel itself, which comes in under what travels.
  const surface = side.getAttribute('data-shared-surface')
  if (surface) side.setAttribute(MOVING_ATTRIBUTE, surface)
}

/** Resolves once `update` is done, before what travels gets there. */
function move(
  from: Element | null,
  parts: string[],
  update: () => Element | null | Promise<Element | null>,
): Promise<void> {
  const root = document.documentElement
  mark(from, parts)
  root.setAttribute(MOVE_ATTRIBUTE, '')
  const transition = document.startViewTransition(async () => mark(await update(), parts))
  current = transition
  // Rejects when another move cuts this one short, which is fine: the page is already where it had to be.
  transition.ready.catch(() => {})
  const end = () => {
    if (current !== transition) return
    current = null
    unmark()
    root.removeAttribute(MOVE_ATTRIBUTE)
  }
  transition.finished.then(end, end)
  return transition.updateCallbackDone
}

/** Opens something out of `from` (a row, a thumbnail). With nothing to share, or nowhere to draw it, it just opens. */
export function openShared(from: Element, open: () => void): void {
  const parts = [...partsOf(from).keys()]
  if (!canMove() || parts.length === 0) {
    open()
    return
  }
  move(from, parts, () => {
    // Mantine puts a dialog on screen one render after it is told to open.
    const landed = new Promise<Element | null>(resolve => {
      onLanded = resolve
      window.setTimeout(resolve, LANDING_TIMEOUT_MS, null)
    })
    origin = { element: from, parts }
    try {
      flushSync(open)
    } finally {
      origin = null
    }
    return landed
  })
}

/**
 * Closes what `openShared` opened: its parts go back to where they came from, if that is still on screen. `backTo` finds
 * it when it was not there while the dialog was open (the assistant's button). The promise is for when it is closed.
 */
export function closeShared(
  surface: Element | null,
  from: SharedOrigin,
  close: () => void,
  backTo?: () => Element | null,
): void | Promise<void> {
  if (!canMove()) {
    close()
    return
  }
  return move(surface, from.parts, () => {
    flushSync(close)
    return isShown(from.element) ? from.element : (backTo?.() ?? null)
  })
}

/** What is being opened right now came out of this; null when it opens on its own (a link, the assistant). */
export function sharedOrigin(): SharedOrigin | null {
  return origin
}

/** The dialog on screen after `openShared`, where the parts arrive. */
export function landShared(surface: Element): void {
  onLanded?.(surface)
  onLanded = null
}
