'use client'

import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

const SLIDE = { layout: { duration: 0.2, ease: 'easeOut' } } as const

/**
 * The page of the screens without the panel around them (login, recuperar, activar): one column in the middle. A step
 * taller or shorter than the one before moves the middle: the column slides there while its `Crossfade` swaps them.
 */
export function CenteredColumn({ className, children }: { className?: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  return (
    <div className="flex min-h-svh items-center justify-center bg-canvas px-5 py-16">
      <motion.div layout={reduced ? false : 'position'} transition={SLIDE} className={cn('w-full', className)}>
        {children}
      </motion.div>
    </div>
  )
}
