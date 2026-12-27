import { useState } from 'react'

export interface ShownView<T> {
  view: T
  /** The `swapKey` of the `Crossfade` around the rows. */
  key: string
}

/**
 * Which filters and page the rows on screen belong to. A list with `keepPreviousData` keeps the old rows while the ones
 * just asked for load (`isPlaceholderData`): until they arrive this is still the old view, so the list fades once, from
 * its old rows to the new ones, and draws each with its own filters.
 *
 * Leave out of `view` what is typed (a search): those rows change in place.
 */
export function useShownView<T>(view: T, isPlaceholderData = false): ShownView<T> {
  const asked = { view, key: JSON.stringify(view) }
  const [shown, setShown] = useState(asked)
  if (isPlaceholderData) return shown
  if (shown.key !== asked.key) setShown(asked)
  return asked
}
