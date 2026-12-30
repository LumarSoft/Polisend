import { useEffect, useRef, type UIEvent } from 'react'

/** How far from the bottom still counts as reading the latest. */
const PINNED_PX = 80

/**
 * For a box of messages that opens on its end and follows the new ones, unless somebody scrolled up to read. `latest`
 * changes with each: the last message's id, or how much is written of it. A new `asked` (what the person just sent) goes
 * to the end wherever they were.
 */
export function useFollowEnd(latest: number | undefined, asked: string | null = null) {
  const ref = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)

  useEffect(() => {
    if (asked !== null) pinned.current = true
  }, [asked])

  useEffect(() => {
    const box = ref.current
    if (!box || !pinned.current) return
    const toEnd = () => box.scrollTo({ top: box.scrollHeight })
    toEnd()
    // A photo takes its place once it loads.
    const later = setTimeout(() => pinned.current && toEnd(), 400)
    return () => clearTimeout(later)
  }, [latest, asked])

  const onScroll = ({ currentTarget: box }: UIEvent<HTMLDivElement>) => {
    pinned.current = box.scrollHeight - box.scrollTop - box.clientHeight < PINNED_PX
  }

  return { ref, onScroll }
}
