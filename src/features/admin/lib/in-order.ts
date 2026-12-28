const tails = new Map<string, Promise<unknown>>()

/**
 * Runs what shares a queue one at a time, in the order it was asked for: two messages reach the customer as they were
 * written, and the last change of a record is the one that stays. One that fails does not stop the next.
 *
 * TanStack Query's own `scope` holds what waits while the browser tab is hidden: a second message would stay unsent
 * until the person came back to the panel.
 */
export function inOrder<T>(queue: string, run: () => Promise<T>): Promise<T> {
  const next = (tails.get(queue) ?? Promise.resolve()).then(run, run)
  tails.set(queue, next)
  const forget = () => {
    if (tails.get(queue) === next) tails.delete(queue)
  }
  next.then(forget, forget)
  return next
}
