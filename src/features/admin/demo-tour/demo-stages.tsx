'use client'

import { useMemo, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Lightbulb, ListChecks, Sparkles, type LucideIcon } from 'lucide-react'
import type { DemoChapter, DemoStep } from './demo-steps'
import { demoTourStore } from './demo-tour-store'

/** Cards come in one after the other. */
function Appear({ i, className, children }: { i: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + i * 0.07, duration: 0.35 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function Title({ step }: { step: DemoStep }) {
  return (
    <>
      <h2 className="mt-3 font-display text-[clamp(28px,3.8vw,42px)] leading-[1.08] font-semibold tracking-tight text-balance text-ink">
        {step.title}
      </h2>
      <p className="mt-3 max-w-[68ch] text-[15.5px] leading-relaxed text-pretty text-ink-3">{step.lead}</p>
    </>
  )
}

/** The welcome: the map of the tour, block by block of the menu. A section's name jumps to its step. */
function IntroStage({ step, steps }: StageProps) {
  const chapters = useMemo(() => {
    const list: { name: DemoChapter; sections: { step: DemoStep; index: number }[] }[] = []
    steps.forEach((item, index) => {
      if (!item.chapter) return
      const last = list[list.length - 1]
      if (last?.name === item.chapter) last.sections.push({ step: item, index })
      else list.push({ name: item.chapter, sections: [{ step: item, index }] })
    })
    return list
  }, [steps])

  return (
    <>
      <Title step={step} />
      <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {chapters.map((chapter, i) => (
          <Appear key={chapter.name} i={i} className="rounded-xl border border-line bg-paper-2/60 p-4">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-ember-2 uppercase">{chapter.name}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {chapter.sections.map(section => (
                <li key={section.step.id}>
                  <button
                    type="button"
                    onClick={() => demoTourStore.go(section.index)}
                    title={`Ir a ${section.step.title}`}
                    className="rounded-md border border-line bg-popover px-2 py-1 text-[13px] text-ink-2 transition-colors hover:border-ember hover:text-ink"
                  >
                    {section.step.title}
                  </button>
                </li>
              ))}
            </ul>
          </Appear>
        ))}
      </div>
      <p className="mt-5 text-[12.5px] leading-snug text-faint">
        Tocá una sección para ir directo a ella. Mientras dura el recorrido podés usar la pantalla de atrás.
      </p>
    </>
  )
}

interface Pointer {
  icon: LucideIcon
  title: string
  text: string
  assistantOnly?: boolean
}

/** Where to look after the tour. */
const POINTERS: Pointer[] = [
  {
    icon: Sparkles,
    title: 'Preguntale al asistente',
    text: 'Con Ctrl K (⌘K en Mac) desde cualquier pantalla: explica cómo se hace algo y te lleva.',
    assistantOnly: true,
  },
  {
    icon: ListChecks,
    title: 'Mirá los paso a paso',
    text: 'En Mejoras, cada novedad se muestra en su pantalla, botón por botón.',
  },
  {
    icon: Lightbulb,
    title: 'Proponé una mejora',
    text: 'Con el botón de la barra de arriba. La leemos y te contestamos en Mejoras.',
  },
]

/** The end: where to go on from. */
function CloseStage({ step, hasAssistant }: StageProps) {
  const pointers = POINTERS.filter(pointer => !pointer.assistantOnly || hasAssistant)
  return (
    <>
      <Title step={step} />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pointers.map((pointer, i) => (
          <Appear key={pointer.title} i={i} className="rounded-xl border border-line bg-paper-2/60 p-4">
            <span className="grid size-9 place-items-center rounded-lg bg-ember-soft text-ember-2">
              <pointer.icon className="size-4.5" />
            </span>
            <h3 className="mt-3 text-[15px] font-semibold text-ink">{pointer.title}</h3>
            <p className="mt-1 text-[13.5px] leading-relaxed text-pretty text-ink-3">{pointer.text}</p>
          </Appear>
        ))}
      </div>
    </>
  )
}

interface StageProps {
  step: DemoStep
  /** The steps the person's role sees. */
  steps: DemoStep[]
  hasAssistant: boolean
}

/** The body of a stage step. */
export function StageContent(props: StageProps) {
  switch (props.step.stage) {
    case 'intro':
      return <IntroStage {...props} />
    case 'close':
      return <CloseStage {...props} />
    default:
      return null
  }
}
