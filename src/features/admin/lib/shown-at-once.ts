import type { Mutation, MutationKey, QueryClient, QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PANEL_IDENTITY_CHANGED, ApiError } from '@/lib/api-client'

/**
 * A change that shows before the API confirms it («Answers at once» in docs/panel/data-fetching.md). Spread it in the
 * `useMutation`: without a connection it fails right away, instead of looking saved until there is one, and the tab
 * asks before closing while it is on its way (`useLeaveGuard`).
 */
export const SHOWN_AT_ONCE = { networkMode: 'always', meta: { shownAtOnce: true } } as const

export function isShownAtOnce(mutation: Mutation): boolean {
  return mutation.meta?.shownAtOnce === true
}

/** A record with its changes still on their way on top, in the order they were made. */
export function withItsChanges<R extends { id: number }, C extends { id: number }>(
  record: R,
  changes: C[],
  apply: (record: R, change: C) => R,
): R {
  return changes.filter(change => change.id === record.id).reduce(apply, record)
}

/** The same for a list. */
export function withChanges<R extends { id: number }, C extends { id: number }>(
  records: R[],
  changes: C[],
  apply: (record: R, change: C) => R,
): R[] {
  if (changes.length === 0) return records
  return records.map(record => withItsChanges(record, changes, apply))
}

/** The same for a page of a list. One that no longer fits its filter stays in place until the list is read again. */
export function pageWithChanges<P extends { data: { id: number }[] }, C extends { id: number }>(
  page: P,
  changes: C[],
  apply: (record: P['data'][number], change: C) => P['data'][number],
): P {
  return changes.length === 0 ? page : { ...page, data: withChanges(page.data, changes, apply) }
}

/**
 * Keeps a confirmed change in what is already loaded, so nothing goes back to how it was until the next read. A read on
 * its way is dropped: it may be from before the change. Invalidate after it.
 */
export async function keepChange<T>(client: QueryClient, queryKey: QueryKey, patch: (data: T) => T): Promise<void> {
  await client.cancelQueries({ queryKey })
  client.setQueriesData<T>({ queryKey }, data => (data === undefined ? undefined : patch(data)))
}

/**
 * Whether the same record has a newer change on its way. The lists are read again after that one: in between, a record
 * marked and unmarked right away would leave its list and come back.
 */
export function changesAgain<C extends { id: number }>(
  client: QueryClient,
  mutationKey: MutationKey,
  change: C,
): boolean {
  const others = client.getMutationCache().findAll({
    mutationKey,
    status: 'pending',
    predicate: ({ state }) => state.variables !== change && (state.variables as C).id === change.id,
  })
  return others.length > 0
}

/** Sends a failed change again as it was, also when the screen it was made on is gone. */
export function resend(client: QueryClient, failed: Mutation): void {
  const cache = client.getMutationCache()
  cache.remove(failed)
  // Its own `onError` tells the person.
  cache
    .build(client, failed.options)
    .execute(failed.state.variables)
    .catch(() => undefined)
}

const UNSAVED = 'unsaved-'

/** Which record's notice it is: a later save of the same one replaces it (`dismissUnsaved`). */
type UnsavedNotice = `${typeof UNSAVED}${string}`

/**
 * Says that a record someone already sees saved was not, whatever screen they are on now. What they wrote is still in
 * the failed change, so «Reintentar» sends it again; the notice stays until then.
 */
export function toastUnsaved<V>(
  client: QueryClient,
  { mutationKey, variables, error }: { mutationKey: MutationKey; variables: V; error: Error },
  { id, message }: { id: UnsavedNotice; message: string },
): void {
  // Neither would go out again: the session is over, or the record is another principal's.
  if (error instanceof ApiError && (error.status === 401 || error.code === PANEL_IDENTITY_CHANGED)) {
    toast.error(message, { id, description: error.status === 401 ? undefined : error.message })
    return
  }
  const failed = client
    .getMutationCache()
    .find({ mutationKey, predicate: mutation => mutation.state.variables === variables })
  toast.error(message, {
    id,
    duration: Infinity,
    action: failed && { label: 'Reintentar', onClick: () => resend(client, failed) },
  })
}

/** The record was saved after all, or (without an id) its panel is gone: another user's, another principal's. */
export function dismissUnsaved(id?: UnsavedNotice): void {
  if (id !== undefined) {
    toast.dismiss(id)
    return
  }
  for (const notice of toast.getToasts()) if (String(notice.id).startsWith(UNSAVED)) toast.dismiss(notice.id)
}
