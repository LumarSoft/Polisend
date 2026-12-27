import { useMediaQuery } from '@mantine/hooks'

/** Little room: a phone, upright or on its side (as wide as a tablet then, but very short). */
const PHONE_QUERY = '(max-width: 767px), (max-height: 500px)'

/** For what is laid out another way on a phone, not only sized (that is the `touch:` variant in panel.css). */
export function useIsPhone(): boolean {
  return useMediaQuery(PHONE_QUERY, false, { getInitialValueInEffect: false }) ?? false
}
