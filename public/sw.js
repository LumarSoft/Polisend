/**
 * The panel's notices with the panel closed (Web Push), registered for /admin only. It has no `fetch` handler on purpose:
 * it stores nothing, so nobody is ever left on an old version of the panel.
 *
 * The notice comes from the API (src/push/push-content.ts): { title, body, url, tag }.
 */
const PANEL = '/admin'
const FALLBACK = { title: 'Polisend', body: 'Hay novedades en el panel.', url: PANEL, tag: 'panel' }

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

function readNotice(data) {
  try {
    return { ...FALLBACK, ...data.json() }
  } catch {
    return FALLBACK
  }
}

/** A screen of the panel, whatever came in the notice. */
function panelUrl(value) {
  const url = new URL(value || PANEL, self.location.origin)
  const inPanel = url.pathname === PANEL || url.pathname.startsWith(`${PANEL}/`)
  return url.origin === self.location.origin && inPanel ? url.pathname + url.search : PANEL
}

/**
 * A notice about something already on screen (`tag`) takes its place. By hand and not with the browser's own `tag`: on a
 * Mac that one changes the old notice without a sound nor a banner, `renotify` or not, and nobody sees the new one.
 */
async function show({ title, body, url, tag }) {
  const onScreen = await self.registration.getNotifications().catch(() => [])
  await self.registration.showNotification(title, {
    body,
    lang: 'es-AR',
    icon: '/icons/panel-192.png',
    badge: '/icons/badge-96.png',
    data: { url: panelUrl(url), tag },
  })
  onScreen.filter(notice => notice.data?.tag === tag).forEach(notice => notice.close())
}

// Every push shows something: Safari takes the permission away from an app that gets one and shows nothing.
self.addEventListener('push', event => event.waitUntil(show(readNotice(event.data))))

async function openPanel(url) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const panel = windows.find(client => new URL(client.url).pathname.startsWith(PANEL))
  if (!panel) return self.clients.openWindow(url)
  // The open panel goes there by itself (usePushNotices): no reload, nothing half written is lost.
  panel.postMessage({ type: 'panel:open', url })
  return panel.focus()
}

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(openPanel(panelUrl(event.notification.data?.url)))
})
