'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { motion, useReducedMotion } from 'framer-motion'
import { Play, Sparkles, X } from 'lucide-react'
import { ActionIcon, Button, Paper, Stack, Text, ThemeIcon } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { ImprovementGuide } from '@/types/api/improvements'
import { useAuth } from '../context/auth-context'
import { useImprovementGuides } from '../hooks/use-improvements'
import { useTour } from '../hooks/use-tour'
import { guideScreenLabel, guideScreenPath, playGuide } from '../lib/improvement-guides'
import { entryHasUnshown, markEntryShown, markImprovementSeen, useImprovementSeen } from '../lib/improvement-seen'
import { Modal } from './panel-modal'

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

/** The ✕ at the corner of the notice. */
function CornerClose({ onClick, label, title }: { onClick?: () => void; label: string; title: string }) {
  return (
    <ActionIcon
      variant="subtle"
      color="gray"
      onClick={onClick}
      aria-label={label}
      title={title}
      className="absolute top-2.5 right-2.5 z-10"
    >
      <X className="size-4" />
    </ActionIcon>
  )
}

/** The notice's icon, with its little entrance. */
function NoticeIcon({ size }: { size: number }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className="mx-auto w-fit"
      initial={reduced ? false : { scale: 0.6, rotate: -12, opacity: 0 }}
      animate={reduced ? undefined : { scale: [0.6, 1.08, 1], rotate: [-12, 6, 0], opacity: 1 }}
      transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
    >
      <ThemeIcon variant="light" size={size} radius="md">
        <Sparkles className={size > 44 ? 'size-6' : 'size-5'} />
      </ThemeIcon>
    </motion.div>
  )
}

/** The notice itself: also the editor's preview. */
export function AnnouncementCard({ guide, more = 0, onPlay, onDismiss, onLater, className }: AnnouncementCardProps) {
  const steps = guide.steps.length

  return (
    <Paper
      withBorder
      radius="lg"
      shadow="xl"
      className={cn('relative overflow-hidden bg-popover text-center text-popover-foreground', className)}
    >
      <CornerClose
        onClick={onLater ?? onDismiss}
        label={onLater ? 'Ver más tarde' : 'Cerrar y no volver a mostrar'}
        title={onLater ? 'Ver más tarde' : 'No volver a mostrar'}
      />

      <div className="relative px-6 pt-7 pb-5">
        <NoticeIcon size={48} />

        <Text size="xs" c="violet" fw={600} mt="md">
          Novedad en {guideScreenLabel(guide.screen)}
        </Text>
        <Text component="h2" fz={18} fw={600} mt={6} className="leading-snug text-balance">
          {guide.title}
        </Text>
        <Text size="sm" c="dimmed" mx="auto" mt={6} maw="34ch" className="leading-relaxed text-pretty">
          {guide.summary}
        </Text>

        <Stack gap="xs" mt="lg">
          {steps > 0 && (
            <Button
              data-announcement-primary
              data-autofocus
              onClick={onPlay}
              fullWidth
              size="sm"
              leftSection={<Play className="size-3.5 fill-current" />}
            >
              Mostrame cómo
              <span className="ml-1 font-normal opacity-80">
                · <span className="font-mono tabular-nums">{steps}</span> {steps === 1 ? 'paso' : 'pasos'}
              </span>
            </Button>
          )}
          <Button
            data-announcement-primary={steps === 0 ? '' : undefined}
            data-autofocus={steps === 0 ? true : undefined}
            variant={steps > 0 ? 'subtle' : 'filled'}
            color={steps > 0 ? 'gray' : undefined}
            onClick={onDismiss}
            fullWidth
            size="sm"
          >
            Entendido
          </Button>
        </Stack>

        {more > 0 && (
          <Text size="xs" c="dimmed" mt="md">
            {more === 1 ? 'Hay 1 novedad más en esta sección.' : `Hay ${more} novedades más en esta sección.`}
          </Text>
        )}
      </div>
    </Paper>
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
    <Paper withBorder radius="lg" shadow="xl" className="relative overflow-hidden bg-popover text-popover-foreground">
      <CornerClose onClick={onLater} label="Ver más tarde" title="Ver más tarde" />

      <div className="relative px-5 pt-6 pb-5">
        <div className="text-center">
          <NoticeIcon size={44} />
          <Text size="xs" c="violet" fw={600} mt="sm">
            Novedades
          </Text>
          <Text component="h2" fz={18} fw={600} mt={4} className="leading-snug">
            Hay <span className="font-mono tabular-nums">{guides.length}</span> novedades en el panel
          </Text>
          <Text size="sm" c="dimmed" mx="auto" mt={4} maw="36ch" className="leading-relaxed text-pretty">
            Elegí una y te mostramos cómo se usa, paso a paso.
          </Text>
        </div>

        <ul className="mt-4 flex max-h-[min(46vh,360px)] flex-col gap-2 overflow-y-auto pr-0.5">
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
                className="rounded-md border border-line-2 bg-card p-3 text-left"
              >
                <Text size="xs" c="dimmed">
                  {guideScreenLabel(guide.screen)} ·{' '}
                  <span className="font-mono tabular-nums">{steps === 1 ? '1 paso' : `${steps} pasos`}</span>
                </Text>
                <Text size="sm" fw={500} mt={2} className="leading-snug">
                  {guide.title}
                </Text>
                <Text size="xs" c="dimmed" mt={4} lineClamp={2} className="leading-relaxed">
                  {guide.summary}
                </Text>
                <Button
                  size="xs"
                  mt="xs"
                  data-announcement-primary={i === 0 ? '' : undefined}
                  data-autofocus={i === 0 ? true : undefined}
                  onClick={() => onPlay(guide)}
                  leftSection={<Play className="size-3.5 fill-current" />}
                >
                  Mostrame cómo
                </Button>
              </motion.li>
            )
          })}
        </ul>

        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="subtle" color="gray" onClick={onLater} className="flex-1">
            Más tarde
          </Button>
          <Button variant="default" onClick={onSeenAll} className="flex-1">
            Ya las vi
          </Button>
        </div>
      </div>
    </Paper>
  )
}

/**
 * What's new, on opening the panel: the novedades this browser hasn't seen (improvements with a screen and a
 * guide, in their first 30 days) open together in the middle of whatever screen the panel lands on, over a blur.
 *
 * - When the panel is opened (signing in, a reload, a new tab) and there is a novedad this sign-in was not
 *   shown yet: so once per sign-in, and again as soon as a new one is published. Never in the middle of work:
 *   one that arrives while the panel is open waits for the next time it is opened.
 * - Seen per browser, not per account: several people share one account and each should see a novedad on
 *   their own computer. "Mostrame cómo" or "Ya las vi" mark it seen; "Más tarde", ✕, Escape or a tap outside
 *   leave it for the next sign-in, or for the next novedad, which brings them along.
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
  const waitingIds = waiting.map(guide => guide.id).join(',')
  const loaded = guides !== undefined && isSeen !== null

  const [open, setOpen] = useState(false)
  // What the dialog shows while it closes, once its marks have already taken them off the list.
  const [closing, setClosing] = useState<ImprovementGuide[]>([])

  // The sign-in this page load already decided for: a novedad that arrives later waits for the next opening.
  const decidedFor = useRef<string | null>(null)

  // Opened when the panel is opened with a novedad this sign-in was not shown yet, a moment after landing
  // (the screen's data and animations settle first).
  useEffect(() => {
    if (!token || !loaded || tour || decidedFor.current === token) return
    const ids = waitingIds ? waitingIds.split(',').map(Number) : []
    if (!entryHasUnshown(token, ids)) {
      decidedFor.current = token
      return
    }
    const timer = window.setTimeout(() => {
      decidedFor.current = token
      markEntryShown(token, ids)
      setOpen(true)
    }, SHOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [token, loaded, waitingIds, tour])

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
    <Modal.Root
      opened={visible}
      // Escape or a tap outside: later, at the next sign-in.
      onClose={hide}
      centered
      size={single ? 420 : 480}
      transitionProps={{ transition: 'pop', duration: 300 }}
      classNames={{ content: 'overflow-visible bg-transparent shadow-none' }}
    >
      <Modal.Overlay backgroundOpacity={0.35} blur={8} />
      <Modal.Content radius="lg">
        <Modal.Body p={0}>
          {shown.length > 0 && (
            <>
              <Modal.Title className="sr-only">
                {single ? `Novedad: ${single.title}` : `Hay ${shown.length} novedades en el panel`}
              </Modal.Title>
              <p className="sr-only">
                {single ? single.summary : 'Elegí una y te mostramos cómo se usa, paso a paso.'}
              </p>
              {single ? (
                <AnnouncementCard guide={single} onPlay={() => play(single)} onDismiss={seeAll} onLater={hide} />
              ) : (
                <WhatsNewList guides={shown} onPlay={play} onSeenAll={seeAll} onLater={hide} />
              )}
            </>
          )}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
