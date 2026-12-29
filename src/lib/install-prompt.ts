/**
 * Chrome, Edge and the Android browsers offer to install the panel with an event that comes once, often before React is
 * up: `src/instrumentation-client.ts` keeps it from the start, for the button in Mi cuenta. Safari has no such event.
 */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let offered: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setOffered(event: InstallPromptEvent | null): void {
  offered = event
  listeners.forEach(listener => listener())
}

export function listenForInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    setOffered(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setOffered(null))
}

export const installPrompt = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  available: (): boolean => offered !== null,
  /** Opens the browser's own question. It answers once: after a no, the browser decides when to offer it again. */
  ask: async (): Promise<void> => {
    const event = offered
    setOffered(null)
    await event?.prompt()
  },
}
