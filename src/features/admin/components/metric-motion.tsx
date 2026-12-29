'use client'

import { useRef, type ReactNode } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCountUp } from '../hooks/use-count-up'
import type { ChangeTone, MetricChange } from '../lib/metrics-format'

export const EASE = [0.16, 1, 0.3, 1] as const

/** With reduced motion: already in place (`initial` is where it ends, as `whileInView` has no `animate` to start from). */
export const STILL = { duration: 0 } as const
const SHOWN_BLOCK = { opacity: 1, y: 0 } as const

/** What is further down the screen moves when it is reached, once. */
export const ON_VIEW = { once: true, margin: '0px 0px -40px 0px' } as const

/** A number that counts up to its value once it is on screen, written by `format` at every step. */
export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const seen = useInView(ref, ON_VIEW)
  const reduced = useReducedMotion()
  const shown = useCountUp(seen || reduced ? value : 0)
  return (
    <>
      <span ref={ref} aria-hidden>
        {format(shown)}
      </span>
      {/* A screen reader gets the number, never a step of the count. */}
      <span className="sr-only">{format(value)}</span>
    </>
  )
}

/** A bar that grows from its start to `share` percent of its track. The number it draws is always written next to it. */
export function GrowBar({ share, index = 0, className }: { share: number; index?: number; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <motion.span
      aria-hidden
      className={cn('block h-full', className)}
      initial={{ width: reduced ? `${share}%` : 0 }}
      whileInView={{ width: `${share}%` }}
      viewport={ON_VIEW}
      transition={reduced ? STILL : { duration: 0.8, ease: EASE, delay: 0.1 + index * 0.08 }}
    />
  )
}

/** A block that rises into place; `index` staggers the blocks of a row. */
export function Reveal({
  index = 0,
  className,
  children,
}: {
  index?: number
  className?: string
  children: ReactNode
}) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduced ? SHOWN_BLOCK : { opacity: 0, y: 10 }}
      whileInView={SHOWN_BLOCK}
      viewport={{ once: true }}
      transition={reduced ? STILL : { duration: 0.45, ease: EASE, delay: index * 0.06 }}
    >
      {children}
    </motion.div>
  )
}

const CHANGE_TONES: Record<ChangeTone, string> = {
  good: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  bad: 'bg-red-500/10 text-red-700 dark:text-red-400',
  neutral: 'bg-muted text-muted-foreground',
}

/** How a number changed, as a small pill: the arrow, how much and against what. */
export function ChangeChip({ change, against }: { change: MetricChange; against: string }) {
  const Icon = change.direction === 'up' ? ArrowUpRight : change.direction === 'down' ? ArrowDownRight : Minus
  return (
    <span
      title={`${change.text} ${against}`}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium tabular-nums',
        CHANGE_TONES[change.tone],
      )}
    >
      <Icon className="size-3" aria-hidden />
      {change.text}
    </span>
  )
}

const LINE_TONES: Record<ChangeTone, string> = {
  good: 'text-emerald-500 dark:text-emerald-400',
  bad: 'text-red-500 dark:text-red-400',
  neutral: 'text-ember',
}

const WIDTH = 100
const HEIGHT = 32
const PAD = 3

/** The drawing, hidden to the right and then whole; the margin outside leaves room for the line's round ends. */
const HIDDEN = 'inset(-4px 100% -4px -4px)'
const SHOWN = 'inset(-4px -4px -4px -4px)'

/**
 * A number's last days as a line that draws itself, over a soft fill. Decoration: the change it shows is said next to
 * it in words. It is uncovered from left to right and not drawn with `pathLength`: with a non-scaling stroke the dashes
 * are measured on the screen and not on the path, and the line came out cut in any card wider than the drawing.
 */
export function Sparkline({ points, tone, className }: { points: number[]; tone: ChangeTone; className?: string }) {
  const reduced = useReducedMotion()
  if (points.length < 2) return null
  const min = Math.min(...points)
  const span = Math.max(...points) - min
  const step = WIDTH / (points.length - 1)
  // A flat series sits in the middle instead of on the floor.
  const y = (value: number) => (span === 0 ? HEIGHT / 2 : HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2))
  const line = points
    .map((value, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(2)},${y(value).toFixed(2)}`)
    .join(' ')
  return (
    <motion.svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden
      className={cn('block h-9 w-full overflow-visible', LINE_TONES[tone], className)}
      initial={reduced ? false : { clipPath: HIDDEN }}
      animate={{ clipPath: SHOWN }}
      transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
    >
      <motion.path
        d={`${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`}
        fill="currentColor"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 0.1 }}
        transition={{ duration: 0.6, delay: 0.5 }}
      />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </motion.svg>
  )
}
