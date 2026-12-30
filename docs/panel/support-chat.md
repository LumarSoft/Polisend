# Support chat

Since 2026-12-28. The people of an office ask for help from the panel and the platform answers from the panel, instead of
on somebody's personal WhatsApp. API: `support-cases` in polisend-api (`/admin/support-cases`,
`/platform/support-cases`). The panel's assistant answers first (`/admin/support-assistant`) and the team follows when the
person asks for it.

Not to be confused with the Owner's «Entrar a dar soporte» (`support-context.tsx`, `support-banner.tsx`), which enters
another person's panel.

## Who uses what

| Side | Roles | Where |
|---|---|---|
| Asks | Owner, SuperAdmin, Admin | «Soporte» in the top bar and over the chat list of Whatsapp, and «Pedir ayuda a soporte» in a chat's menu |
| Answers | Developer, partner | Ayuda › Soporte, `/admin/soporte`; Plataforma › Soporte for a partner that works inside an organization, which asks for no help itself |

- A person sees only their own cases, whatever their role. They read the answers as «Soporte de Polisend»; the platform
  sees who of its own answered.
- `useSupportChat()` (`context/support-chat-context.tsx`) opens the panel from anywhere: `openHome()`, `openCase(id)`,
  `openConsultation(id)`, `askAbout(share, topic)`. What is being written survives closing it.
- `/admin/soporte` is in `PLATFORM_ONLY_PATHS`: an office that pastes it goes back to Inicio (the partner that works inside one does not).

## The assistant answers first

- «Nueva consulta» asks the assistant (`support-consultation.tsx`, `useSupportConsultation`). It is the same chat engine
  as the panel's assistant (`useAssistant` with another `AssistantChannel`), on its own routes and with its own list:
  a consultation never shows among the assistant's conversations.
- It costs the office no tokens and works on every plan, also where the assistant is not included or is paused. The API
  limits the questions of each person per hour.
- Under each answer: «Se resolvió» and «Hablar con soporte». The second opens the team's form (`support-case-form.tsx`),
  where topic, something to show and more text are all optional, and says that support will read the conversation.
  Sending it opens the case with the whole consultation in it, and only then the e-mail goes out.
- Nobody is left waiting for the assistant: an answer that fails keeps «Hablar con soporte», one that takes 30 s offers
  it, and a question the API could not take (assistant off, limit reached, no connection) opens the team's form with the
  text and the files in place.
- An Owner looking at the whole network (no principal chosen) writes straight to the team: the assistant answers about
  one principal's data.
- The list mixes both kinds (`supportEntries`): «Con el asistente», «Resuelta» or the case's own state.
- The platform reads a consultation only once it became a case, with a short summary on top that the person does not see.
  Of the rest it only gets this month's counts (`AssistantAttended`).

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
