'use client'

import type { ReactNode, Ref } from 'react'
import { AnimatePresence, motion, PresenceContext, useIsPresent, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

/** What comes in takes a little longer than what goes out, so a table's grey header never dips on the way. */
const FADE_IN = { duration: 0.2, ease: 'easeOut' } as const
const FADE_OUT = { duration: 0.15, ease: 'easeIn' } as const
const INSTANT = { duration: 0 } as const

const FILL = 'flex min-h-0 flex-1 flex-col'

interface LayerProps {
  fill: boolean
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * One of the two contents. The one leaving is inert: no click, focus or screen reader reaches it. What is inside keeps
 * its own entrance animations: without the empty context, the `initial={false}` below would turn them off too.
 */
function Layer({ fill, children, ref }: LayerProps) {
  const present = useIsPresent()
  const reduced = useReducedMotion()
  return (
    <motion.div
      ref={ref}
      inert={!present}
      // Framer takes the one leaving out of the flow only if it had a size: hidden until now (a phone's other half), it
      // would share the room with the new one.
      className={cn(fill && FILL, !present && 'absolute inset-0')}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: reduced ? INSTANT : FADE_IN }}
      exit={{ opacity: 0, transition: reduced ? INSTANT : FADE_OUT }}
    >
      <PresenceContext value={null}>{children}</PresenceContext>
    </motion.div>
  )
}

/**
 * Two contents that take each other's place in the same spot (a skeleton and its data, a tab and the next one) fade
 * into one another instead of cutting. They swap when `swapKey` changes: name the state (`listState`), never the data,
 * so a page of a list or a poll only updates what is inside. What is there on the first render (data already in the
 * cache) shows at once.
 *
 * The content leaving comes out of the flow, so the new one takes its place and its height right away. Its top margin
 * would shift it at that moment: put that space on `className` (the wrapper), not on the content.
 *
 * Going from one screen to another is not this: see «Crossfade between screens» in panel.css.
 */
export function Crossfade({
  swapKey,
  fill = false,
  className,
  children,
}: {
  swapKey: string
  /** Inside a flex column whose content scrolls: takes the height that is left. */
  fill?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('relative', fill && FILL, className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <Layer key={swapKey} fill={fill}>
          {children}
        </Layer>
      </AnimatePresence>
    </div>
  )
}

/** The usual `swapKey` of a list: loading, failed, empty or with its rows. */
export function listState(list: { isLoading: boolean; isError: boolean; isEmpty?: boolean }): string {
  if (list.isError) return 'error'
  if (list.isLoading) return 'loading'
  return list.isEmpty ? 'empty' : 'ready'
}
