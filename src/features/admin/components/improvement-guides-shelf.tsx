'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Play } from 'lucide-react'
import { Button, Group, Text } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { ImprovementGuide } from '@/types/api/improvements'
import { useImprovementGuides } from '../hooks/use-improvements'
import { guideScreenLabel, guideScreenPath, playGuide } from '../lib/improvement-guides'
import { AREA_ICON, improvementDate } from './improvement-card'

/** Tiles shown before "Ver todos". */
const FIRST_TILES = 4

function GuideTile({ guide, index }: { guide: ImprovementGuide; index: number }) {
  const reduced = useReducedMotion()
  const Icon = AREA_ICON[guide.area]
  const steps = guide.steps.length
  const date = improvementDate(guide)

  return (
    <motion.button
      type="button"
      onClick={() => playGuide(guide)}
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index, 6) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="group flex items-start gap-3 rounded-md border border-line-2 bg-card p-3 text-left transition-colors hover:border-ember/50 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ember focus-visible:outline-none"
    >
      <span className="relative grid size-9 shrink-0 place-items-center rounded-sm bg-ember-soft text-ember-2 transition-colors group-hover:bg-ember group-hover:text-on-ember">
        <Icon className="size-4 transition-opacity group-hover:opacity-0" />
        <Play className="absolute size-3.5 fill-current opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      <span className="min-w-0 flex-1">
        <Text component="span" size="xs" c="dimmed" display="block">
          {guideScreenLabel(guide.screen)} ·{' '}
          <span className="font-mono tabular-nums">{steps === 1 ? '1 paso' : `${steps} pasos`}</span>
          {date && (
            <span className="hidden sm:inline">
              {' '}
              · <span className="font-mono tabular-nums">{date}</span>
            </span>
          )}
        </Text>
        <Text component="span" size="sm" fw={500} mt={2} lineClamp={2} className="leading-snug">
          {guide.title}
        </Text>
      </span>
    </motion.button>
  )
}

/**
 * "Paso a paso" at the top of Mejoras: every improvement that has a guide, to watch it again on its
 * screen. The same guides each screen offered once with its announcement card.
 */
export function ImprovementGuidesShelf() {
  const { data } = useImprovementGuides()
  const [expanded, setExpanded] = useState(false)
  const guides = (data ?? []).filter(guide => guide.steps.length > 0 && !!guideScreenPath(guide.screen))
  if (guides.length === 0) return null

  const shown = expanded ? guides : guides.slice(0, FIRST_TILES)

  return (
    <section aria-labelledby="mejoras-paso-a-paso" className="mb-6">
      <Group gap="xs" align="baseline" mb="sm" className="gap-y-1">
        <Text component="h2" id="mejoras-paso-a-paso" fz={14} fw={600} className="flex items-center gap-1.5">
          <Play className="size-3.5 fill-ember-2 text-ember-2" />
          Paso a paso
        </Text>
        <Text size="xs" c="dimmed">
          Mirá de nuevo cómo se usa cada novedad, en su pantalla.
        </Text>
      </Group>
      <div className="grid gap-2 sm:grid-cols-2">
        {shown.map((guide, i) => (
          <GuideTile key={guide.id} guide={guide} index={i} />
        ))}
      </div>
      {guides.length > FIRST_TILES && (
        <Button
          variant="subtle"
          size="compact-sm"
          mt="xs"
          onClick={() => setExpanded(open => !open)}
          rightSection={<ChevronDown className={cn('size-3.5 transition-transform', expanded && 'rotate-180')} />}
        >
          {expanded ? 'Ver menos' : `Ver todos (${guides.length})`}
        </Button>
      )}
    </section>
  )
}
