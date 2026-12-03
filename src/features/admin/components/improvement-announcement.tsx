'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { motion, useReducedMotion } from 'framer-motion'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { Play, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ImprovementGuide } from '@/types/api/improvements'
import { useAuth } from '../context/auth-context'
import { useImprovementGuides } from '../hooks/use-improvements'
import { useTour } from '../hooks/use-tour'
import { guideScreenLabel, guideScreenPath, playGuide } from '../lib/improvement-guides'
import { entryAlreadyShown, markEntryShown, markImprovementSeen, useImprovementSeen } from '../lib/improvement-seen'

/** Lets the first screen settle (data, its own animations) before the dialog opens. */
const SHOW_AFTER_MS = 1100
/** The guide starts once the notice and its blur are gone. */
const GUIDE_AFTER_CLOSE_MS = 280

interface AnnouncementCardProps {
  guide: Pick<ImprovementGuide, 'title' | 'summary' | 'screen' | 'steps'>
  /** More announcements waiting on this screen after this one. */
  more?: number
  onPlay?: () => void
  onDismiss?: () => void
  /** The ✕ leaves it for later instead of marking it seen. */
  onLater?: () => void
  className?: string
}

/** The notice itself: also the editor's preview. */
export function AnnouncementCard({ guide, more = 0, onPlay, onDismiss, onLater, className }: AnnouncementCardProps) {
  const reduced = useReducedMotion()
  const steps = guide.steps.length

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border border-line-2 bg-popover text-center text-popover-foreground shadow-[0_30px_80px_-20px_rgb(0_0_0/0.5),0_2px_10px_-2px_rgb(0_0_0/0.1)]',
        className,
      )}
    >
      {/* A soft glow of the panel's colour behind the top. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-28 left-1/2 h-56 w-[130%] -translate-x-1/2 rounded-full bg-ember/20 blur-3xl"
      />

      <button
        type="button"
        onClick={onLater ?? onDismiss}
        aria-label={onLater ? 'Ver más tarde' : 'Cerrar y no volver a mostrar'}
        title={onLater ? 'Ver más tarde' : 'No volver a mostrar'}
        className="absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-full text-faint transition-colors hover:bg-secondary hover:text-ink"
      >
        <X className="size-4" />
      </button>

      <div className="relative px-6 pt-8 pb-6 sm:px-8">
        <motion.span
          className="mx-auto grid size-14 place-items-center rounded-2xl bg-ember text-on-ember shadow-[0_14px_34px_-12px_var(--color-ember)]"
          initial={reduced ? false : { scale: 0.6, rotate: -12, opacity: 0 }}
          animate={reduced ? undefined : { scale: [0.6, 1.08, 1], rotate: [-12, 6, 0], opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        >
          <Sparkles className="size-7" />
        </motion.span>

        <p className="mt-4 text-[11px] font-semibold tracking-[0.18em] text-ember-2 uppercase">
          Novedad en {guideScreenLabel(guide.screen)}
        </p>
        <h2 className="mt-2 font-display text-[20px] leading-snug font-semibold tracking-tight text-balance text-ink">
          {guide.title}
        </h2>
        <p className="mx-auto mt-2 max-w-[34ch] text-[14px] leading-relaxed text-pretty text-ink-3">{guide.summary}</p>

        <div className="mt-6 flex flex-col gap-2">
          {steps > 0 && (
            <Button data-announcement-primary onClick={onPlay} className="group h-11 w-full text-[14px]">
              <Play className="size-4 fill-current transition-transform group-hover:scale-110" />
              Mostrame cómo
              <span className="font-normal opacity-80">· {steps === 1 ? '1 paso' : `${steps} pasos`}</span>
            </Button>
          )}
          <Button
            data-announcement-primary={steps === 0 ? '' : undefined}
            variant={steps > 0 ? 'ghost' : 'default'}
            onClick={onDismiss}
            className={cn('h-10 w-full', steps > 0 && 'text-ink-3')}
          >
            Entendido
          </Button>
        </div>

        {more > 0 && (
          <p className="mt-4 text-[12px] text-faint">
            {more === 1 ? 'Hay 1 novedad más en esta sección.' : `Hay ${more} novedades más en esta sección.`}
          </p>
        )}
      </div>
    </div>
  )
}

interface WhatsNewListProps {
  guides: ImprovementGuide[]
  onPlay: (guide: ImprovementGuide) => void
  onSeenAll: () => void
  onLater: () => void
}

/** Several novedades at once: each one with its own "Mostrame cómo". */
function WhatsNewList({ guides, onPlay, onSeenAll, onLater }: WhatsNewListProps) {
  const reduced = useReducedMotion()

  return (
    <div className="relative overflow-hidden rounded-3xl border border-line-2 bg-popover text-popover-foreground shadow-[0_30px_80px_-20px_rgb(0_0_0/0.5),0_2px_10px_-2px_rgb(0_0_0/0.1)]">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-28 left-1/2 h-56 w-[130%] -translate-x-1/2 rounded-full bg-ember/20 blur-3xl"
      />

      <button
        type="button"
        onClick={onLater}
        aria-label="Ver más tarde"
        title="Ver más tarde"
        className="absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-full text-faint transition-colors hover:bg-secondary hover:text-ink"
      >
        <X className="size-4" />
      </button>

      <div className="relative px-5 pt-7 pb-5 sm:px-7">
        <div className="text-center">
          <motion.span
            className="mx-auto grid size-12 place-items-center rounded-2xl bg-ember text-on-ember shadow-[0_14px_34px_-12px_var(--color-ember)]"
            initial={reduced ? false : { scale: 0.6, rotate: -12, opacity: 0 }}
            animate={reduced ? undefined : { scale: [0.6, 1.08, 1], rotate: [-12, 6, 0], opacity: 1 }}
            transition={{
              duration: 0.7,
              delay: 0.12,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <Sparkles className="size-6" />
          </motion.span>
          <p className="mt-3 text-[11px] font-semibold tracking-[0.18em] text-ember-2 uppercase">Novedades</p>
          <h2 className="mt-1.5 font-display text-[20px] leading-snug font-semibold tracking-tight text-ink">
            Hay {guides.length} novedades en el panel
          </h2>
          <p className="mx-auto mt-1 max-w-[36ch] text-[13.5px] leading-relaxed text-pretty text-ink-3">
            Elegí una y te mostramos cómo se usa, paso a paso.
          </p>
        </div>

        <ul className="mt-5 flex max-h-[min(46vh,360px)] flex-col gap-2 overflow-y-auto pr-0.5">
          {guides.map((guide, i) => {
            const steps = guide.steps.length
            return (
              <motion.li
                key={guide.id}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: 0.15 + Math.min(i, 6) * 0.05,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="rounded-2xl border border-line-2 bg-card p-3.5 text-left"
              >
                <p className="text-[11.5px] text-faint">
                  {guideScreenLabel(guide.screen)} · {steps === 1 ? '1 paso' : `${steps} pasos`}
                </p>
                <p className="mt-0.5 text-[14px] leading-snug font-medium text-ink">{guide.title}</p>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-ink-3">{guide.summary}</p>
                <Button
                  size="sm"
                  data-announcement-primary={i === 0 ? '' : undefined}
                  onClick={() => onPlay(guide)}
                  className="group mt-2.5 h-8"
                >
                  <Play className="size-3.5 fill-current transition-transform group-hover:scale-110" />
                  Mostrame cómo
                </Button>
              </motion.li>
            )
          })}
        </ul>

        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="ghost" onClick={onLater} className="h-10 flex-1 text-ink-3">
            Más tarde
          </Button>
          <Button variant="outline" onClick={onSeenAll} className="h-10 flex-1">
            Ya las vi
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * What's new, on signing in: the novedades this browser hasn't seen (improvements with a screen and a guide,
 * in their first 30 days) open together in the middle of whatever screen the panel lands on, over a blur.
 *
 * - Once per sign-in (a reload or another tab of the same session doesn't reopen it).
 * - Seen per browser, not per account: several people share one account and each should see a novedad on
 *   their own computer. "Mostrame cómo" or "Ya las vi" mark it seen; "Más tarde", ✕, Escape or a tap outside
 *   leave it for the next sign-in.
 * - "Mostrame cómo" takes the person to the novedad's screen and runs its guide; when it ends, the others
 *   still waiting can be reopened from the toast.
 * The guides stay in Mejoras → «Paso a paso» to replay.
 */
export function ImprovementAnnouncement() {
  const { token } = useAuth()
  const { data: guides } = useImprovementGuides()
  const isSeen = useImprovementSeen()
  const { tour } = useTour()

  const waiting = isSeen
    ? (guides ?? []).filter(
        guide => guide.announce && guide.steps.length > 0 && !!guideScreenPath(guide.screen) && !isSeen(guide.id),
      )
    : []
  const hasWaiting = waiting.length > 0

  const [open, setOpen] = useState(false)
  // What the dialog shows while it closes, once its marks have already taken them off the list.
  const [closing, setClosing] = useState<ImprovementGuide[]>([])

  // Opened once per sign-in, a moment after landing (the screen's data and animations settle first).
  useEffect(() => {
    if (!token || !hasWaiting || tour || entryAlreadyShown(token)) return
    const timer = window.setTimeout(() => {
      markEntryShown(token)
      setOpen(true)
    }, SHOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [token, hasWaiting, tour])

  // Nothing left (seen in another tab): it closes on its own.
  const visible = open && hasWaiting && !tour
  const shown = visible ? waiting : closing

  const hide = () => {
    setClosing(waiting)
    setOpen(false)
  }
  const seeAll = () => {
    hide()
    waiting.forEach(guide => markImprovementSeen(guide.id))
  }
  const play = (target: ImprovementGuide) => {
    const others = waiting.length - 1
    hide()
    markImprovementSeen(target.id)
    window.setTimeout(
      () =>
        playGuide(target, {
          onFinish: () =>
            others > 0
              ? toast.success('¡Listo! Si lo necesitás de nuevo, está en Mejoras.', {
                  description: others === 1 ? 'Te queda 1 novedad por ver.' : `Te quedan ${others} novedades por ver.`,
                  action: { label: 'Ver', onClick: () => setOpen(true) },
                  duration: 10_000,
                })
              : toast.success('¡Listo! Si lo necesitás de nuevo, está en Mejoras.'),
        }),
      GUIDE_AFTER_CLOSE_MS,
    )
  }

  const single = shown.length === 1 ? shown[0] : null

  return (
    <DialogPrimitive.Root
      open={visible}
      onOpenChange={next => {
        // Escape or a tap outside: later, at the next sign-in.
        if (!next) hide()
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[49] bg-black/25 backdrop-blur-md duration-300 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 dark:bg-black/45" />
        <DialogPrimitive.Content
          onOpenAutoFocus={event => {
            // The main button, not the ✕ at the top.
            event.preventDefault()
            ;(event.currentTarget as HTMLElement | null)
              ?.querySelector<HTMLElement>('[data-announcement-primary]')
              ?.focus()
          }}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-90 data-open:slide-in-from-bottom-4 data-open:duration-500 data-open:ease-[cubic-bezier(0.34,1.4,0.64,1)] data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:duration-200',
            single ? 'w-[min(420px,calc(100vw-32px))]' : 'w-[min(480px,calc(100vw-32px))]',
          )}
        >
          {shown.length > 0 && (
            <>
              <DialogPrimitive.Title className="sr-only">
                {single ? `Novedad: ${single.title}` : `Hay ${shown.length} novedades en el panel`}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                {single ? single.summary : 'Elegí una y te mostramos cómo se usa, paso a paso.'}
              </DialogPrimitive.Description>
              {single ? (
                <AnnouncementCard guide={single} onPlay={() => play(single)} onDismiss={seeAll} onLater={hide} />
              ) : (
                <WhatsNewList guides={shown} onPlay={play} onSeenAll={seeAll} onLater={hide} />
              )}
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
