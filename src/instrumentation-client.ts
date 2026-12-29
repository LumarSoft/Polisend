import { BACK_EVENT } from '@/features/admin/lib/back-event'
import { listenForInstallPrompt } from '@/lib/install-prompt'

listenForInstallPrompt()

// Runs before Next adds its own `popstate` listener, the only way to be ahead of it: a listener of the panel comes later,
// and browsers do not agree on `capture` going first on window. With nobody listening (the landing) Next goes on as always.
window.addEventListener(
  'popstate',
  event => {
    const next = window.dispatchEvent(new Event(BACK_EVENT, { cancelable: true }))
    if (!next) event.stopImmediatePropagation()
  },
  true,
)
