'use client'

import { useRef, type ReactNode } from 'react'
import { useInView, useReducedMotion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCountUp } from '../hooks/use-count-up'
import type { ChangeTone, MetricChange } from '../lib/metrics-format'

/*
 * How the numbers of Métricas move. The boxes never do: what is inside them counts, grows or draws itself, once, when
 * it is reached.
 *
 * All of it is a CSS transition from a state that is kept (`useSeen`) and not Framer's `initial`/`whileInView`: Next
 * keeps a screen mounted when somebody leaves it (`cacheComponents`), and on the way back Framer played every entrance
 * again, lines and bars from zero under numbers that were already there.
 */

export const EASE = [0.16, 1, 0.3, 1] as const
const EASE_CLASS = 'ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none'

/** True from the first time the element is on screen, for good. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null)
  const seen = useInView(ref, { once: true, margin: '0px 0px -40px 0px' })
  return { ref, seen }
}

/** A number that counts up to its value once it is on screen, written by `format` at every step. */
export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const { ref, seen } = useSeen<HTMLSpanElement>()
  const reduced = useReducedMotion()
  const shown = useCountUp(seen || reduced ? value : 0)
  return (
    <span className="inline-grid tabular-nums">
      {/* Holds the room of the final number: what is next to it would move with every new digit. */}
      <span aria-hidden className="invisible col-start-1 row-start-1">
        {format(value)}
      </span>
      <span ref={ref} aria-hidden className="col-start-1 row-start-1">
        {format(shown)}
      </span>
      {/* A screen reader gets the number, never a step of the count. */}
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}

/** A bar that grows from its start to `share` percent of its track. The number it draws is always written next to it. */
export function GrowBar({ share, index = 0, className }: { share: number; index?: number; className?: string }) {
  const { ref, seen } = useSeen<HTMLSpanElement>()
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn('block h-full transition-[width] duration-[800ms]', EASE_CLASS, className)}
      style={{ width: seen ? `${share}%` : 0, transitionDelay: `${100 + index * 80}ms` }}
    />
  )
}

/** Something that arrives after what is around it (its room is already there). A new `key` fades the new content in. */
export function FadeIn({ className, children }: { className?: string; children: ReactNode }) {
  const { ref, seen } = useSeen<HTMLSpanElement>()
  return (
    <span
      ref={ref}
      className={cn('transition-opacity duration-300', EASE_CLASS, seen ? 'opacity-100' : 'opacity-0', className)}
    >
      {children}
    </span>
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

function sparklinePath(points: number[]): string {
  const min = Math.min(...points)
  const span = Math.max(...points) - min
  const step = WIDTH / (points.length - 1)
  // A flat series sits in the middle instead of on the floor.
  const y = (value: number) => (span === 0 ? HEIGHT / 2 : HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2))
  return points.map((value, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(2)},${y(value).toFixed(2)}`).join(' ')
}

/**
 * A number's last days as a line that draws itself, over a soft fill. Decoration: the change it shows is said next to
 * it in words. The history comes in an answer of its own, later than the number: until then the room is already taken,
 * so the card does not grow when it arrives.
 *
 * It is uncovered from left to right and not drawn with a dash: with a non-scaling stroke the dashes are measured on
 * the screen and not on the path, and the line came out cut in any card wider than the drawing.
 */
export function Sparkline({ points, tone, className }: { points?: number[]; tone: ChangeTone; className?: string }) {
  return (
    <div aria-hidden className={cn('h-9 w-full', className)}>
      {points && points.length > 1 ? <SparklineDrawing line={sparklinePath(points)} tone={tone} /> : null}
    </div>
  )
}

function SparklineDrawing({ line, tone }: { line: string; tone: ChangeTone }) {
  const { ref, seen } = useSeen<HTMLDivElement>()
  return (
    <div
      ref={ref}
      className={cn('h-full transition-[clip-path] duration-[900ms]', EASE_CLASS)}
      style={{ clipPath: seen ? SHOWN : HIDDEN }}
    >
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className={cn('block size-full overflow-visible', LINE_TONES[tone])}
      >
        <path d={`${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`} fill="currentColor" opacity={0.1} />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  )
}
