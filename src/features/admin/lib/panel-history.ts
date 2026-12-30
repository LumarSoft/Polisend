import { addTransitionType, startTransition } from 'react'
import { BACK_EVENT } from './back-event'

/**
 * The panel's address and its steps back.
 *
 * The URL's query says what a screen shows: its tab, its filters, its page and the record open over it. It is read with
 * `useAddressParams` and the hooks built on it, and written here, so a reload, a shared link and Back all show the same.
 * Nothing that is typed goes in it (a search is a name, a DNI, a plate): the address stays in the browser's history.
 *
 * What opens over a screen (a record, a dialog, the assistant, a chat on a phone) takes a step of the browser's history,
 * so Back closes it instead of leaving the screen. Closing it by hand does not go back: the browser goes back later, and
 * would undo the link that closed it. Its step stays spare instead: the next thing to open uses it, and Back passes over it.
 */

/** The transition of a change that stays on the screen: AdminShell does not fade the whole screen for it. */
export const SAME_SCREEN = 'same-screen'

/** Where a history entry keeps its step, next to Next's own keys. */
const STEP_KEY = 'panelStep'

/** Time for what Back closed to be off the screen. What is still open then refused to close. */
const CLOSING_MS = 500

/**
 * What belongs to one visit of a screen, not to how it was left: the menu does not take you back to it. The chat of
 * Whatsapp is not here: it is part of the screen, and the office goes back and forth with one open.
 */
const PASSING_PARAMS = ['cliente', 'siniestro', 'novedad', 'numero', 'kind', 'id', 'seccion', 'alta', 'nuevo']

interface Step {
  /** One visit of a screen: the entries it added share it. */
  screen: string
  /** How many things can be open over the screen at this entry; 0 is the screen alone. */
  depth: number
}

/** Closes something. The promise is for what does not close at once: a record travels back to its row first. */
export type CloseLayer = () => void | Promise<void>

/** Something open over the screen that Back closes. */
interface Layer {
  /** The step it closes with: Back to a lower one closes it. */
  depth: number
  close: CloseLayer
}

export type AddressChanges = Record<string, string | null>

let layers: Layer[] = []
/** Where the browser was before the Back or Forward being handled. */
let last: { step: Step | null; path: string; search: string } = { step: null, path: '', search: '' }
/** The browser is going back or forward to another screen. */
let returning = false
/** Each screen's address as it was left, by path. */
const leftAt = new Map<string, string>()
/** How far down each screen was, by path. */
const scrolledTo = new Map<string, number>()
const listeners = new Set<() => void>()

function currentStep(): Step | null {
  const state: unknown = window.history.state
  if (typeof state !== 'object' || state === null || !(STEP_KEY in state)) return null
  return state[STEP_KEY] as Step
}

const currentUrl = () => window.location.pathname + window.location.search

function urlWith(changes: AddressChanges, url = currentUrl()): string {
  const [path, search] = url.split('?')
  const params = new URLSearchParams(search)
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) params.delete(name)
    else params.set(name, value)
  }
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

/** Takes note of where the browser is and tells the screen. */
function settle(): void {
  const { pathname, search } = window.location
  last = { step: currentStep(), path: pathname, search }
  const params = new URLSearchParams(search)
  PASSING_PARAMS.forEach(name => params.delete(name))
  leftAt.set(pathname, params.size > 0 ? `${pathname}?${params}` : pathname)
  listeners.forEach(listener => listener())
}

/** Writes the entry. With the URL as it was only the step changes, which is no business of Next's. */
function write(method: 'pushState' | 'replaceState', url: string, step: Step | null): void {
  if (url === currentUrl()) {
    window.history[method]({ ...window.history.state, [STEP_KEY]: step ?? undefined }, '', url)
  } else {
    follow(method, url, step)
  }
  settle()
}

/**
 * Writes the entry and has Next follow its URL, in a transition as it does a navigation. The state goes without Next's
 * own key (`__NA`) on purpose: with it Next takes the write for one of its own and useSearchParams does not change.
 */
function follow(method: 'pushState' | 'replaceState', url: string, step: Step | null): void {
  startTransition(() => {
    addTransitionType(SAME_SCREEN)
    window.history[method](step && { [STEP_KEY]: step }, '', url)
  })
}

const nextDepth = () => Math.max(0, ...layers.map(layer => layer.depth)) + 1

/** The entry of something about to open over the screen: the spare one, if there is one, or a new one. */
function takeStep(url: string): void {
  const step = currentStep()
  if (step && step.depth >= nextDepth()) {
    if (url !== currentUrl()) write('replaceState', url, step)
    return
  }
  const base = step ?? { screen: crypto.randomUUID(), depth: 0 }
  if (!step) write('replaceState', currentUrl(), base)
  write('pushState', url, { screen: base.screen, depth: base.depth + 1 })
}

/** Back closed what it could: what is still open (something is being saved) gets its step again. */
function keepRefused(screen: string): void {
  const step = currentStep()
  if (step?.screen !== screen) return
  for (let depth = step.depth + 1; depth < nextDepth(); depth += 1) write('pushState', currentUrl(), { screen, depth })
}

/** Back or Forward, before Next knows: `preventDefault` keeps it from Next, which only has to do with other screens. */
function onBack(event: Event): void {
  const from = last
  const step = currentStep()
  if (!step || step.screen !== from.step?.screen) {
    returning = true
    return
  }
  event.preventDefault()
  if (step.depth > from.step.depth) {
    follow('replaceState', currentUrl(), step)
    settle()
    return
  }
  // The address comes along: a filter picked meanwhile stays, and what closes takes its own part out of it.
  window.history.replaceState(window.history.state, '', from.path + from.search)
  settle()
  const closing = layers.filter(layer => layer.depth > step.depth).reverse()
  if (closing.length === 0) {
    window.history.back()
    return
  }
  // On a busy computer a record takes long to leave: that is not refusing, so the time counts from when it is done.
  void Promise.allSettled(closing.map(layer => layer.close())).then(() => {
    window.setTimeout(keepRefused, CLOSING_MS, step.screen)
  })
}

export const panelHistory = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  /** The address right now, path and query. */
  address: currentUrl,

  /** Starts listening to Back and Forward; the returned function stops. */
  start(): () => void {
    settle()
    window.addEventListener(BACK_EVENT, onBack)
    return () => window.removeEventListener(BACK_EVENT, onBack)
  },

  /** Next finished a navigation: the address is another one, and so are the steps under what is still open. */
  navigated(): void {
    returning = false
    const step = currentStep()
    const { pathname, search } = window.location
    const same = last.path === pathname && last.search === search
    if (same && last.step?.screen === step?.screen && last.step?.depth === step?.depth) return
    layers.forEach((layer, index) => {
      layer.depth = Math.min(index + 1, step?.depth ?? 0)
    })
    settle()
  },

  /** Opens something the address names (`?cliente=12`), with a step of its own for Back to close it. */
  open: (changes: AddressChanges) => takeStep(urlWith(changes)),

  /**
   * Something is open over the screen: Back closes it. Without `ownStep` it takes the one `open` gave it, and what came
   * with the address (a link) has none: Back goes to where the link was. The returned function says it closed.
   */
  addLayer(close: CloseLayer, ownStep: boolean): () => void {
    if (ownStep) takeStep(currentUrl())
    const layer: Layer = { close, depth: Math.min(nextDepth(), currentStep()?.depth ?? 0) }
    layers = [...layers, layer]
    return () => {
      layers = layers.filter(open => open !== layer)
    }
  },

  /** Where the menu goes: the screen as it was left. */
  leftAt: (path: string): string => leftAt.get(path) ?? path,

  /** Another session: how the last one left each screen is not for this one. */
  forget(): void {
    leftAt.clear()
    scrolledTo.clear()
  },

  /** Another principal: the address starts over too. */
  reset(): void {
    if (window.location.search) write('replaceState', window.location.pathname, currentStep())
    panelHistory.forget()
  },

  scrolled(top: number): void {
    // Going back, the browser is already on the other screen while this one is still shown.
    if (!returning) scrolledTo.set(window.location.pathname, top)
  },

  /** Where a screen that just came on starts: where it was when going back to it, its top otherwise. */
  takeScroll(path: string): number {
    const top = returning ? (scrolledTo.get(path) ?? 0) : 0
    returning = false
    return top
  },
}

/**
 * Changes the URL's query without a navigation: what the screen shows changes with it. `path` is the screen that asks:
 * one already left (its Excel finished uploading) changes how the menu finds it, never the address of the one now on.
 */
export function setUrlParams(changes: AddressChanges, path = window.location.pathname): void {
  if (path !== window.location.pathname) {
    const left = leftAt.get(path)
    if (left) leftAt.set(path, urlWith(changes, left))
    return
  }
  const url = urlWith(changes)
  if (url !== currentUrl()) write('replaceState', url, currentStep())
}
