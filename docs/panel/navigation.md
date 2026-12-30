# Navigation

A reload, a shared link and the browser's Back show the same screen. The address is the only place where a screen keeps
its tab, its filters, its page and the record open over it: no `useState` beside it.

## The address

| What | Hook (`hooks/use-address.ts`) | Example |
| --- | --- | --- |
| Filters and page | `useAddressFilters(FILTERS)` | `?estado=resolved&pagina=2` |
| Tab | `useUrlTab(TABS, fallback)` | `?tab=resultados` |
| Record open over the screen | `useAddressRecord('cliente')` | `?cliente=12` |
| Month of a screen | `useMonthFilter()` | `?mes=2026-11` |
| Zone, principal, group, producer | `useNetworkListFilter()` | `?principal=2` |
| Anything else | `useSetAddress()` | |

`FILTERS` lives outside the component and says how each value is written, with the helpers of `lib/address-params.ts`:

```ts
const FILTERS = {
  status: choice('estado', STATUSES, 'pending'),
  page: PAGE_PARAM,
}
const [{ status, page }, setFilters] = useAddressFilters(FILTERS)
```

- Names are in Spanish, like the paths. The value a screen starts with is never written.
- Any change but the page itself goes back to page 1. `useLastPage` handles a page that is not there any more.
- A value that is not valid, or an id that no longer exists (a zone, a producer, a number), is ignored: the screen shows
  what it starts with, never an empty select.
- **What somebody types never goes in it.** A search is a name, a DNI, a plate or a phone, and the address stays in the
  browser's history and in whatever link is shared. Internal ids are fine. «Desde mi última visita» stays out too: it
  means something else for whoever opens the link.
- Never `history.replaceState` or `router.replace` by hand: the whole screen would fade and Back would lose its step.
- Something that ends after the screen was left (a save, an upload) writes with `useSetAddress` (the hooks above do): it
  changes how the menu finds that screen, never the address of the one now on.

Links from outside a screen (the assistant, notices, e-mails) use these, so keep them working: `cliente`, `siniestro`,
`novedad`, `kind` + `id`, `conversation`, `linea`, `caso`, `estado`, `numero`, `tab`, `vista`, `seccion`, and in Usuarios `principal`, `grupo`, `nuevo`, `alta`.

- A link to a chat always carries `linea=todas` (`inboxConversationHref`): a SuperAdmin's Whatsapp opens on the office's
  number, and a chat of another branch would not be in the list.
- What the link of an e-mail or a notice opens survives the login (`lib/kept-link.ts`). A new one of those goes there too.

The menu goes back to each screen as it was left, less what belongs to one visit (`PASSING_PARAMS` in
`lib/panel-history.ts`: the open record and the like). From the screen itself, its menu entry starts it over.

## Back

What opens over a screen takes a step of the browser's history (`lib/panel-history.ts`), so Back closes it instead of
leaving the screen. Nothing to do as long as each thing is made with its piece:

- **Dialogs**: `Modal` from `components/panel-modal.tsx`, never Mantine's own (`Modal.Stack` included).
- **Records**: `useAddressRecord` + `useRecordDialog`. The step is the address's.
- **Something else over the screen** (a drawer, a side panel): `useBackLayer(open, onClose)`.
- A dialog that is saving refuses to close, and gets its step back half a second later. When closing takes longer, the
  `onClose` of `useBackLayer` returns a promise (a record travelling back to its row does).

Closing by hand does not call `history.back()`: its step stays spare, the next thing to open uses it and Back passes over
it. Next hears `popstate` before any listener of the panel, so `src/instrumentation-client.ts`, which runs before Next,
asks the panel first (`lib/back-event.ts`).

Going back to a screen finds it where it was; any other way in starts at its top (`AddressSync`).

## Titles

A new screen goes in `lib/screen-titles.ts`, which names the top bar and the browser's tab, and its `page.tsx` exports
`metadata = screenMetadata('/admin/…')`. Never a client's name: anyone can see a tab.

## Errors and wrong addresses

| Where | File |
| --- | --- |
| A screen of the panel broke (the menu stays) | `app/admin/(panel)/error.tsx` → `ScreenError` |
| The panel's shell, or a page without it (login) | `app/admin/error.tsx` |
| No such screen in the panel | `app/admin/(panel)/[...missing]` → `not-found.tsx` → `ScreenNotFound` |
| The landing broke | `app/(site)/error.tsx` |
| A layout broke | `app/global-error.tsx` |
| No such page, outside the panel | `app/global-not-found.tsx` (each half has its own root layout, so none applies) |

- «Reintentar» drops the queries kept in memory before trying: the answer that broke the screen may be one of them.
- `global-not-found.tsx` is part of every page for Next: what it imports, all of them load. That is why its fonts are its
  own, without preload (`app/global-not-found-fonts.ts`). After touching it, check that the login still preloads two.

## Trying it

Check Back in a build (`pnpm build && pnpm start`), not in `pnpm dev`: there React runs the effects twice when a hidden
screen comes back, and a dialog that was in the address may not open again. It does not happen in production.
