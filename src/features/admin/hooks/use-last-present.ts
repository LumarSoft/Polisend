import { useState } from 'react'

/**
 * The value, or the last one there was once it is null. A dialog open while there is a record (`opened={id !== null}`)
 * fades out after the record is gone: with this it keeps showing it until it closes, instead of an empty or failed one.
 */
export function useLastPresent<T>(value: T | null): T | null {
  const [last, setLast] = useState(value)
  if (value !== null && value !== last) setLast(value)
  return value ?? last
}
