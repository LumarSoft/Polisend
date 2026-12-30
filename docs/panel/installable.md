# Installable panel and notices

The panel installs as an app on a phone or a computer and gives notices with it closed. No store is involved: it is the
same site, so a deploy reaches everybody the next time they open it.

## Installing

- The panel has its own manifest, `public/panel.webmanifest` (starts at `/admin`), linked from `app/admin/layout.tsx`.
  The landing keeps its own at `/manifest.webmanifest`, served by a route handler in `app/(site)`. Do not go back to
  `app/manifest.ts`: Next links that one from every page, the panel's included, and the panel would install as the landing.
- Android and computers: the browser offers it, or the button of the notices card (`lib/install-prompt.ts` keeps the
  browser's offer, which arrives only once and early).
- iPhone: only by hand, from Safari's Share menu, "Agregar a Inicio". There is no button for it, so the card explains it.
  Where Share is depends on the iOS version and on the person's tab layout: on the bar, inside "···" (iOS 26, compact) or
  inside the page menu, the lines at the left of the address (iOS 27, compact). "Abrir como app web" has to stay on.
  Apple's page: https://support.apple.com/es-lamr/guide/iphone/iphea86e5236/ios
- Icons: `public/icons`. The maskable one keeps the logo inside the circle Android may cut out; `badge-96.png` is the white
  shape Android shows in its status bar.

## The service worker has no cache

`public/sw.js` only shows notices and opens them. It has no `fetch` handler on purpose: what it stored would leave people
on an old version of the panel after a deploy. The panel does not work without a connection.

## Notices

- The person turns them on in Mi cuenta (`push-notices-card.tsx`), in each device apart. What they are about and who gets
  them is the API's (`src/push`): the panel only keeps the browser's subscription and the choices.
- Ask for the permission inside the tap and before anything else that waits (`askPermission`): an iPhone refuses it
  otherwise, and after a "no" only the phone's settings turn it back on.
- Every push has to show something. Safari takes the permission away from an app that receives one and stays quiet.
- One about something already on screen takes its place, by hand in `sw.js`: with the browser's own `tag` a Mac changes the
  old one without a sound nor a banner, and nobody sees the new one.
- On a computer nothing has to be installed, only the browser open. The icon is the system's choice: the browser's from a
  tab, Polisend's from the installed panel (on a Mac since Chrome 152, which then asks for macOS's own permission:
  https://developer.chrome.com/blog/notification-attribution-macos).
- A notice never carries what the client wrote, nor a DNI or a plate: it shows on a locked phone.
- A tap with the panel open goes to the screen without reloading (`usePushNotices`), so nothing half written is lost.
- Each one opens what it is about: a claim, a request or a plan, its screen; a request for an advisor, a cancellation or a
  Triunfo outage have no record of their own, so the matter opens itself (`matter-sheet.tsx`, `?novedad=<id>`), with the
  whole text, its state and the way to the chat. The title in Asuntos pendientes does the same (`lib/matter-link.ts`), and
  so does the link of the mail each office gets. The API writes those links (`matterUrl` in its `src/push/push-content.ts`):
  the two have to agree.
- Which number's: until the person chooses one, a SuperAdmin's device rings with the office's number only and an Admin's
  with all it sees. `numberChosen` tells «nobody chose» from «Todos los que veo», which are both `phoneNumberId: null`.
- Signing out turns them off in that device (`forgetPushDevice`). With no VAPID keys in the API, the card does not show.

## On an iPhone

- Text in a field is 16px (`panel.css`): with less, iOS zooms the page into the field and leaves it zoomed.
- `viewportFit: 'cover'` lets a screen know where the home bar is. What sits at the bottom of a screen (a composer, the
  footer of the menu) adds `env(safe-area-inset-bottom)` to its own padding, and drops it while its box is being written in.
- The installed panel has no downloads: `saveBlob` (`lib/download.ts`) opens the Share sheet. Always save files with it.
- A menu inside the side menu renders inside it (`withinPortal={!isMobile}`): on a phone the side menu is a dialog, and a
  tap on anything drawn outside it only closes it.

## Trying it

Service workers need `https` or `localhost`. Chrome on a computer covers the whole path with the API's VAPID keys set. The
iPhone simulator installs the panel and asks for the permission, but refuses the subscription ("User denied push
permission") with the permission given: notices on an iPhone are tried on a real one.
