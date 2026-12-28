# Data fetching

## React Query

- Use TanStack Query (React Query) for all server state — no `useEffect + fetch` for data loading
- Define query keys as constants in `src/lib/query-keys.ts`
- Mutations use `useMutation` with `onSuccess` / `onError` callbacks

## Answers at once

A chat message and a change of state (a task, a claim, a solicitud, a matter, taking or giving back a chat) show before
the API answers. Nothing is written in the cache until then: the reading hooks lay the changes on their way over what
the API said, so a failed one goes back by itself. To add one:

- The mutation spreads `SHOWN_AT_ONCE` (`lib/shown-at-once.ts`) and has a key in `MUTATION_KEYS`. Its variables are the
  whole change: the record's id, what changes and `startedIn: panelIdentityFor(token)`.
- One function applies the change to a record (`lib/record-changes.ts`), exactly as the API leaves it. The reading
  hooks use it in `select` over `usePendingChanges(key)`; `onSuccess` uses it with `keepChange`.
- `mutationFn` goes through `inOrder(...)` (`lib/in-order.ts`), so two changes of one record arrive in order. `onSettled`
  invalidates, unless `changesAgain` says a newer change of that record is on its way.
- Say what failed in the `onError` of the hook, naming the record: the person may be on another screen by then, and the
  callbacks of `mutate(...)` do not run once its component is gone. If they wrote something, use `toastUnsaved`
  («Reintentar» sends it again).
- Not for what cannot be taken back or needs the API's answer to go on (deleting, creating, sending a campaign).

Chat messages have their own outbox (`lib/inbox-outbox.ts`): one that fails stays in its chat, to send again or discard.

## Reading a record before it opens

- What opens a record spreads `useRecordPrefetch()` (`<Table.Tr {...prefetch.client(id)}>`): it is read as the mouse
  rests on it. Its query lives in `lib/record-queries.ts`, shared with the hook that opens it.
- Never a chat: reading its messages marks them as read for the whole office.

## Services layer

- All API calls live in `src/services/` — components and hooks never call `fetch` directly
- One file per domain: `src/services/policies.service.ts`, `src/services/clients.service.ts`
- Every service function must have typed request params and typed return value

## Typing

- Define request and response types in `src/types/api/`
- Never trust the API response as `any` — always parse and type it
