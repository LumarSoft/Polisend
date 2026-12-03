'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, ChevronUp, Minus, Presentation, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useRole } from '../hooks/use-role'
import { DEMO_CASES } from './demo-cases'
import { DemoChat } from './demo-chat'
import { DEMO_SKILLS, DEMO_STATS, DEMO_STATS_SOURCE, DEMO_STEPS, type DemoStep } from './demo-steps'
import { demoTourStore, useDemoTour } from './demo-tour-store'

/** Breathing room between an element and its ring. */
const PAD = 5

/** The steps the person's role has screens for (an Admin has no Balance or Usuarios). */
function useDemoSteps(): DemoStep[] {
  const { canManageOrg } = useRole()
  return useMemo(() => DEMO_STEPS.filter(step => !step.manageOnly || canManageOrg), [canManageOrg])
}

/** The screen a step shows: its own, or the one the closest step before it went to. */
function hrefAt(steps: DemoStep[], index: number): string | undefined {
  for (let i = index; i >= 0; i--) if (steps[i].href) return steps[i].href
  return undefined
}

/** What a step rings: its entry in the menu (only a step that goes to a screen) and its anchors on screen. */
function selectorsOf(step: DemoStep): string[] {
  const selectors = (step.anchors ?? []).map(anchor => `[data-help~="${anchor}"]`)
  if (step.href && !step.stage) selectors.unshift(`[data-sidebar="sidebar"] a[href="${step.href}"]`)
  return selectors
}

/** The first element of each selector that is on screen with a size, where it is now. */
function measure(selectors: string[]): DOMRect[] {
  const rects: DOMRect[] = []
  for (const selector of selectors) {
    for (const node of document.querySelectorAll<HTMLElement>(selector)) {
      const rect = node.getBoundingClientRect()
      const onScreen =
        rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth
      if (rect.width >= 4 && rect.height >= 4 && onScreen) {
        rects.push(rect)
        break
      }
    }
  }
  return rects
}

function sameRects(a: DOMRect[], b: DOMRect[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (rect, i) =>
        Math.abs(rect.top - b[i].top) < 0.5 &&
        Math.abs(rect.left - b[i].left) < 0.5 &&
        Math.abs(rect.width - b[i].width) < 0.5 &&
        Math.abs(rect.height - b[i].height) < 0.5,
    )
  )
}

/** Rings what the step is about and follows it while the screen loads, scrolls or the menu unfolds. */
function DemoRings({ step }: { step: DemoStep }) {
  const [rects, setRects] = useState<DOMRect[]>([])
  const selectors = useMemo(() => selectorsOf(step), [step])

  useEffect(() => {
    let frame = 0
    const track = () => {
      const next = measure(selectors)
      setRects(prev => (sameRects(prev, next) ? prev : next))
      frame = requestAnimationFrame(track)
    }
    frame = requestAnimationFrame(track)
    return () => cancelAnimationFrame(frame)
  }, [selectors])

  return (
    <>
      {rects.map((rect, i) => (
        <div
          key={`${step.id}-${i}`}
          aria-hidden
          className="pointer-events-none fixed z-[90] animate-in rounded-xl ring-[3px] ring-ember transition-all duration-300 ease-out fade-in-0"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        >
          <span className="absolute inset-0 rounded-xl motion-safe:animate-[guide-pulse_1.6s_ease-out_infinite]" />
        </div>
      ))}
    </>
  )
}

/** A bar split by chapter, filled up to the step on screen. */
function ChapterProgress({ steps, index }: { steps: DemoStep[]; index: number }) {
  const chapters = useMemo(() => {
    const list: { name: string; first: number; count: number }[] = []
    steps.forEach((step, i) => {
      const last = list[list.length - 1]
      if (last?.name === step.chapter) last.count++
      else list.push({ name: step.chapter, first: i, count: 1 })
    })
    return list
  }, [steps])

  return (
    <div className="flex gap-1" aria-hidden>
      {chapters.map(chapter => {
        const done = Math.min(Math.max(index - chapter.first + 1, 0), chapter.count)
        return (
          <button
            key={chapter.name}
            type="button"
            tabIndex={-1}
            title={chapter.name}
            onClick={() => demoTourStore.go(chapter.first)}
            className="h-1.5 overflow-hidden rounded-full bg-line-strong transition-opacity hover:opacity-80"
            style={{ flexGrow: chapter.count }}
          >
            <span
              className="block h-full rounded-full bg-ember transition-[width] duration-300"
              style={{ width: `${(done / chapter.count) * 100}%` }}
            />
          </button>
        )
      })}
    </div>
  )
}

interface NavProps {
  index: number
  total: number
  onBack: () => void
  onNext: () => void
}

function NavButtons({ index, total, onBack, onNext, size = 'sm' }: NavProps & { size?: 'sm' | 'lg' }) {
  const last = index === total - 1
  return (
    <div className="flex items-center gap-2">
      {index > 0 && (
        <Button variant="ghost" size={size} onClick={onBack} className="text-ink-3">
          <ArrowLeft className="size-4" /> Atrás
        </Button>
      )}
      <Button size={size} onClick={onNext}>
        {last ? (
          <>
            <Check className="size-4" /> Terminar
          </>
        ) : (
          <>
            Siguiente <ArrowRight className="size-4" />
          </>
        )}
      </Button>
    </div>
  )
}

/** The card beside the screen being shown: what it is and what to say about it. */
function DockedCard({ step, steps, index, onBack, onNext }: NavProps & { step: DemoStep; steps: DemoStep[] }) {
  const reduced = useReducedMotion()
  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Recorrido de presentación"
      className="pointer-events-auto fixed right-4 bottom-4 z-[100] w-[min(410px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line-2 bg-popover text-popover-foreground shadow-[0_28px_70px_-18px_rgb(0_0_0/0.5)]"
    >
      <div className="px-4 pt-3.5">
        <ChapterProgress steps={steps} index={index} />
      </div>
      <div className="p-4 pt-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-ember-2 uppercase">
            <Presentation className="size-3.5" />
            {step.chapter}
          </span>
          <span className="ml-auto text-[12px] text-faint tabular-nums">
            {index + 1} de {steps.length}
          </span>
          <button
            type="button"
            onClick={demoTourStore.toggleMinimized}
            aria-label="Achicar el recorrido"
            title="Achicar para mostrar la pantalla"
            className="grid size-7 place-items-center rounded-full text-faint transition-colors hover:bg-secondary hover:text-ink"
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            onClick={demoTourStore.stop}
            aria-label="Terminar el recorrido"
            className="-mr-1.5 grid size-7 place-items-center rounded-full text-faint transition-colors hover:bg-secondary hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <motion.div
          key={step.id}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <h3 className="mt-2 font-display text-[19px] leading-snug font-semibold tracking-tight text-pretty text-ink">
            {step.title}
          </h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-pretty text-ink-3">{step.lead}</p>
          {step.points && (
            <ul className="mt-3 space-y-2">
              {step.points.map(point => (
                <li key={point} className="flex gap-2 text-[13.5px] leading-snug text-pretty text-ink-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-ember" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          )}
        </motion.div>

        <div className="mt-4 flex items-center gap-2">
          <span className="hidden text-[11.5px] text-faint md:inline">← → para avanzar</span>
          <div className="ml-auto">
            <NavButtons index={index} total={steps.length} onBack={onBack} onNext={onNext} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** The card folded down, to show the screen without it. */
function MinimizedPill({ step, index, total, onBack, onNext }: NavProps & { step: DemoStep }) {
  return (
    <div className="pointer-events-auto fixed right-4 bottom-4 z-[100] flex items-center gap-1 rounded-full border border-line-2 bg-popover p-1 pl-1 text-popover-foreground shadow-[0_16px_40px_-14px_rgb(0_0_0/0.45)]">
      <button
        type="button"
        onClick={onBack}
        disabled={index === 0}
        aria-label="Paso anterior"
        className="grid size-8 place-items-center rounded-full text-ink-3 transition-colors hover:bg-secondary disabled:opacity-40"
      >
        <ArrowLeft className="size-4" />
      </button>
      <button
        type="button"
        onClick={demoTourStore.toggleMinimized}
        className="flex items-center gap-2 rounded-full px-2.5 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-secondary"
      >
        <Presentation className="size-4 text-ember" />
        <span className="tabular-nums text-faint">
          {index + 1}/{total}
        </span>
        <span className="max-w-[180px] truncate">{step.title.split(':')[0]}</span>
        <ChevronUp className="size-4 text-faint" />
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label="Paso siguiente"
        className="grid size-8 place-items-center rounded-full bg-ember text-on-ember transition-opacity hover:opacity-90"
      >
        <ArrowRight className="size-4" />
      </button>
    </div>
  )
}

/** The welcome: what Polisend is and the numbers of an office that uses it. */
function IntroStage({ step }: { step: DemoStep }) {
  return (
    <>
      <h2 className="mt-3 max-w-[18ch] font-display text-[clamp(28px,4vw,44px)] leading-[1.05] font-semibold tracking-tight text-balance text-ink">
        {step.title}
      </h2>
      <p className="mt-4 max-w-[62ch] text-[16px] leading-relaxed text-pretty text-ink-3">{step.lead}</p>
      <p className="mt-7 text-[12px] font-semibold tracking-[0.12em] text-faint uppercase">{DEMO_STATS_SOURCE}</p>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        {DEMO_STATS.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.08, duration: 0.35 }}
            className="rounded-xl border border-line bg-paper-2/60 p-4"
          >
            <div className="font-display text-[clamp(24px,3vw,34px)] leading-none font-semibold text-ember tabular-nums">
              {stat.value}
            </div>
            <div className="mt-2 text-[13px] leading-snug text-pretty text-ink-3">{stat.label}</div>
          </motion.div>
        ))}
      </div>
    </>
  )
}

/** What the WhatsApp assistant solves on its own. */
function SkillsStage({ step }: { step: DemoStep }) {
  return (
    <>
      <h2 className="mt-3 font-display text-[clamp(24px,3.2vw,36px)] leading-tight font-semibold tracking-tight text-balance text-ink">
        {step.title}
      </h2>
      <p className="mt-3 max-w-[64ch] text-[15.5px] leading-relaxed text-pretty text-ink-3">{step.lead}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DEMO_SKILLS.map((skill, i) => (
          <motion.div
            key={skill.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.07, duration: 0.35 }}
            className="rounded-xl border border-line bg-paper-2/60 p-4"
          >
            <span className="grid size-9 place-items-center rounded-lg bg-ember-soft text-ember-2">
              <skill.icon className="size-4.5" />
            </span>
            <h3 className="mt-3 text-[15px] font-semibold text-ink">{skill.title}</h3>
            <p className="mt-1 text-[13.5px] leading-relaxed text-pretty text-ink-3">{skill.text}</p>
          </motion.div>
        ))}
      </div>
    </>
  )
}

/** Real chats, each played on a phone. */
function CasesStage({ step }: { step: DemoStep }) {
  const [caseId, setCaseId] = useState(DEMO_CASES[0].id)
  const chat = DEMO_CASES.find(c => c.id === caseId) ?? DEMO_CASES[0]
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <h2 className="mt-3 font-display text-[clamp(24px,3.2vw,36px)] leading-tight font-semibold tracking-tight text-ink">
          {step.title}
        </h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-pretty text-ink-3">{step.lead}</p>
        <div className="mt-5 grid gap-2" role="tablist" aria-label="Casos">
          {DEMO_CASES.map(c => {
            const selected = c.id === chat.id
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setCaseId(c.id)}
                className={cn(
                  'rounded-xl border px-4 py-3 text-left transition-colors',
                  selected ? 'border-ember bg-ember-soft' : 'border-line hover:border-line-strong hover:bg-paper-2/60',
                )}
              >
                <span className={cn('block text-[14.5px] font-semibold', selected ? 'text-ember-2' : 'text-ink')}>
                  {c.title}
                </span>
                <span className="mt-0.5 block text-[12.5px] text-faint">{c.when}</span>
              </button>
            )
          })}
        </div>
        <motion.div
          key={chat.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-[14px] leading-relaxed text-pretty text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span className="font-semibold">Resultado: </span>
          {chat.outcome}
        </motion.div>
      </div>
      <div className="h-[min(620px,calc(100svh-180px))] min-h-[420px]">
        <DemoChat chat={chat} />
      </div>
    </div>
  )
}

/** How a new office starts. */
function CloseStage({ step }: { step: DemoStep }) {
  return (
    <>
      <h2 className="mt-3 font-display text-[clamp(28px,4vw,44px)] leading-[1.05] font-semibold tracking-tight text-balance text-ink">
        {step.title}
      </h2>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-3">{step.lead}</p>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2">
        {(step.points ?? []).map((point, i) => (
          <motion.li
            key={point}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.1, duration: 0.35 }}
            className="flex gap-3 rounded-xl border border-line bg-paper-2/60 p-4"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ember font-display text-[15px] font-semibold text-on-ember">
              {i + 1}
            </span>
            <span className="text-[14.5px] leading-snug text-pretty text-ink-2">{point}</span>
          </motion.li>
        ))}
      </ol>
    </>
  )
}

/** A step in the middle of a dimmed page: the welcome, the assistant, real chats or the close. */
function Stage({ step, steps, index, onBack, onNext }: NavProps & { step: DemoStep; steps: DemoStep[] }) {
  const wide = step.stage === 'cases'
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-4">
      <div aria-hidden className="absolute inset-0 animate-in bg-black/55 backdrop-blur-sm fade-in-0 duration-300" />
      <motion.div
        key={step.id}
        role="dialog"
        aria-modal
        aria-label={step.title}
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'relative max-h-[calc(100svh-2rem)] w-full overflow-y-auto rounded-3xl border border-line-2 bg-popover p-6 text-popover-foreground shadow-[0_40px_100px_-24px_rgb(0_0_0/0.6)] md:p-9',
          wide ? 'max-w-[1040px]' : 'max-w-[920px]',
        )}
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.14em] text-ember-2 uppercase">
            <Presentation className="size-4" />
            {step.chapter}
          </span>
          <div className="min-w-0 flex-1">
            <ChapterProgress steps={steps} index={index} />
          </div>
          <span className="text-[12.5px] text-faint tabular-nums">
            {index + 1} de {steps.length}
          </span>
          <button
            type="button"
            onClick={demoTourStore.stop}
            aria-label="Terminar el recorrido"
            className="-mr-2 grid size-8 place-items-center rounded-full text-faint transition-colors hover:bg-secondary hover:text-ink"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {step.stage === 'intro' && <IntroStage step={step} />}
        {step.stage === 'skills' && <SkillsStage step={step} />}
        {step.stage === 'cases' && <CasesStage step={step} />}
        {step.stage === 'close' && <CloseStage step={step} />}

        <div className="mt-7 flex items-center gap-3">
          <span className="hidden text-[12px] text-faint md:inline">
            Con las flechas ← → del teclado también avanzás
          </span>
          <div className="ml-auto">
            <NavButtons index={index} total={steps.length} onBack={onBack} onNext={onNext} size="lg" />
          </div>
        </div>
      </motion.div>
    </div>
  )
}

/**
 * The presentation tour: a demo of the whole panel for a meeting with productores, started from the
 * sidebar's button. Each step takes the panel to its screen and rings its menu entry while a card says
 * what to tell; the person keeps using the real screen underneath. The arrow keys (and a presenter's
 * remote, which sends PageUp/PageDown) move it.
 */
export function DemoTour() {
  const { active, step, minimized } = useDemoTour()
  const steps = useDemoSteps()
  const router = useRouter()
  const index = Math.min(step, steps.length - 1)
  const current = steps[index]
  const href = active ? hrefAt(steps, index) : undefined

  // Go to the step's screen when the step changes, not when the person moves around inside it.
  useEffect(() => {
    if (href && window.location.pathname !== href.split('?')[0]) router.push(href)
  }, [href, index, router])

  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault()
        if (index < steps.length - 1) demoTourStore.go(index + 1)
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        demoTourStore.go(index - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, index, steps.length])

  if (!active || !current || typeof document === 'undefined') return null

  const onBack = () => demoTourStore.go(index - 1)
  const onNext = () => (index < steps.length - 1 ? demoTourStore.go(index + 1) : demoTourStore.stop())
  const nav = { index, total: steps.length, onBack, onNext }

  return createPortal(
    <>
      {!current.stage && <DemoRings step={current} />}
      {current.stage ? (
        <Stage step={current} steps={steps} {...nav} />
      ) : minimized ? (
        <MinimizedPill step={current} {...nav} />
      ) : (
        <DockedCard step={current} steps={steps} {...nav} />
      )}
    </>,
    document.body,
  )
}
