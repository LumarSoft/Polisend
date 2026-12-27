import { useState } from 'react'

/**
 * What a dialog shows, kept as it was from the moment it closes. Closing is often what empties it (the record is gone,
 * the selection is cleared), and without this it would change its words while it fades out. When the value is the
 * record itself and null means closed, `useLastPresent` is enough.
 */
export function useWhileOpen<T>(value: T, open: boolean): T {
  const [last, setLast] = useState<T>(() => value)
  if (open && last !== value) setLast(() => value)
  return open ? value : last
}
