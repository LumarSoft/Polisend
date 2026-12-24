import { useSyncExternalStore } from 'react'

/**
 * The panel tour (a walk through every section of the office's menu, started from the sidebar). It lives
 * outside React and in sessionStorage, so it carries on across the screens it visits and survives a reload in
 * the middle of it.
 */
export interface DemoTourState {
  active: boolean
  /** Index in the steps the person's role sees (see useDemoSteps). */
  step: number
  /** The card folded down to a small pill, to show the screen without it. */
  minimized: boolean
}

const STORAGE_KEY = 'panel-demo-tour'
const OFF: DemoTourState = { active: false, step: 0, minimized: false }

function read(): DemoTourState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return OFF
    const saved = JSON.parse(raw) as Partial<DemoTourState>
    const step = typeof saved.step === 'number' && Number.isInteger(saved.step) && saved.step >= 0 ? saved.step : 0
    return { active: saved.active === true, step, minimized: saved.minimized === true }
  } catch {
    return OFF
  }
}

let state: DemoTourState | null = null
const listeners = new Set<() => void>()

function current(): DemoTourState {
  state ??= typeof window === 'undefined' ? OFF : read()
  return state
}

function set(next: Partial<DemoTourState>) {
  state = { ...current(), ...next }
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // A private window: the tour still runs, it only does not survive a reload.
  }
  for (const listener of listeners) listener()
}

export const demoTourStore = {
  get: current,
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  start: () => set({ active: true, step: 0, minimized: false }),
  go: (step: number) => set({ step: Math.max(0, step), minimized: false }),
  toggleMinimized: () => set({ minimized: !current().minimized }),
  stop: () => set(OFF),
}

export function useDemoTour(): DemoTourState {
  return useSyncExternalStore(demoTourStore.subscribe, demoTourStore.get, () => OFF)
}
