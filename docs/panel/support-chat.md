# Support chat

Since 2026-12-28. The people of an office ask for help from the panel and the platform answers from the panel, instead of
on somebody's personal WhatsApp. API: `support-cases` in polisend-api (`/admin/support-cases`,
`/platform/support-cases`).

Not to be confused with the Owner's «Entrar a dar soporte» (`support-context.tsx`, `support-banner.tsx`), which enters
another person's panel.

## Who uses what

| Side | Roles | Where |
|---|---|---|
| Asks | Owner, SuperAdmin, Admin | «Soporte» in the top bar and over the chat list of Whatsapp, and «Pedir ayuda a soporte» in a chat's menu |
| Answers | Developer, partner | Ayuda › Soporte, `/admin/soporte` |

- A person sees only their own cases, whatever their role. They read the answers as «Soporte de Polisend»; the platform
  sees who of its own answered.
- `useSupportChat()` (`context/support-chat-context.tsx`) opens the panel from anywhere: `openHome()`, `openCase(id)`,
  `askAbout(share, topic)`. What is being written survives closing it.
- `/admin/soporte` is in `PLATFORM_ONLY_PATHS`: an office that pastes it goes back to Inicio.

## What support may see

Opening a case never lets anybody in. The person picks one thing (a WhatsApp chat, a solicitud, an asegurado, a claim) and
support reads that, live and read-only, until the case is closed or the person takes it back. Reopening a case brings
none of it back.

- The platform reads it only through `/platform/support-cases/:id/shares/:shareId` (and `/messages` for a chat). Never
  point one of its screens at an `/admin/*` route: they answer 403 to it, on purpose.
- `useSharedData` keeps nothing in the cache (`gcTime: 0`), and a 403 or 404 takes what was on screen away.
- The pieces of the office's own screens are reused (`PolizaCard`, `Row`, `CoveragesList`, `InboxMessageBubble`), without
  their actions.

## Links of the e-mails

`/admin?soporte=12` opens the person's case over the screen; `/admin/soporte?caso=12` is the platform's. Opened without a
session, `lib/support-link.ts` keeps the case until the login ends.

## Refreshing

An open conversation asks every 3 s and the unread counts every 20 s, as in Whatsapp: there are no sockets.
