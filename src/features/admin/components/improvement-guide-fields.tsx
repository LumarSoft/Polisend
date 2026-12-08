'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2 } from 'lucide-react'
import { ActionIcon, Button, Checkbox, Group, Paper, Select, Text, TextInput, Textarea, ThemeIcon } from '@mantine/core'
import { MAX_GUIDE_STEPS, type ImprovementStep } from '@/types/api/improvements'
import { GUIDE_SCREENS, KNOWN_ANCHORS, guideScreenLabel } from '../lib/improvement-guides'
import { AnnouncementCard } from './improvement-announcement'
import { GuideCard } from './guide-card'

/** Mantine's Select takes no empty value: «Sin aviso» goes as this one. */
const NO_SCREEN = 'none'

export const EMPTY_STEP: ImprovementStep = { title: '', text: null, target: null, waitForClick: false }

interface GuideFieldsProps {
  screen: string | null
  steps: ImprovementStep[]
  onScreenChange: (screen: string | null) => void
  onStepsChange: (steps: ImprovementStep[]) => void
}

/** "Aviso y paso a paso" in the improvement's form: the screen it is announced on and its steps. */
export function ImprovementGuideFields({ screen, steps, onScreenChange, onStepsChange }: GuideFieldsProps) {
  const setStep = (index: number, patch: Partial<ImprovementStep>) =>
    onStepsChange(steps.map((step, i) => (i === index ? { ...step, ...patch } : step)))
  const move = (index: number, by: -1 | 1) => {
    const next = [...steps]
    const [step] = next.splice(index, 1)
    next.splice(index + by, 0, step)
    onStepsChange(next)
  }

  return (
    <Paper withBorder radius="md" p="md" className="flex flex-col gap-3">
      <div>
        <Text fz={14} fw={600} className="flex items-center gap-1.5">
          <Sparkles className="size-4 text-ember-2" /> Aviso y paso a paso
        </Text>
        <Text size="xs" c="dimmed" mt={2} className="leading-relaxed">
          El aviso se abre en el medio de la pantalla que elijas, una sola vez en cada navegador (los primeros 30 días),
          con el paso a paso para usar lo nuevo. Después se puede volver a ver desde Mejoras.
        </Text>
      </div>

      <Select
        id="improvement-screen"
        label="Pantalla del aviso"
        size="sm"
        allowDeselect={false}
        value={screen ?? NO_SCREEN}
        onChange={value => {
          const next = value && value !== NO_SCREEN ? value : null
          onScreenChange(next)
          if (next && steps.length === 0) onStepsChange([{ ...EMPTY_STEP }])
        }}
        data={[
          { value: NO_SCREEN, label: 'Sin aviso (solo en Mejoras)' },
          ...GUIDE_SCREENS.map(s => ({ value: s.id, label: s.label })),
        ]}
      />

      {screen && (
        <>
          <datalist id="guide-anchors">
            {KNOWN_ANCHORS.map(anchor => (
              <option key={anchor} value={anchor} />
            ))}
          </datalist>

          <ol className="flex flex-col gap-2">
            {steps.map((step, i) => (
              <Paper
                component="li"
                key={i}
                withBorder
                radius="md"
                p="sm"
                className="flex flex-col gap-2 bg-secondary/40"
              >
                <Group gap={6} wrap="nowrap">
                  <ThemeIcon size={22} radius="xl" variant="filled" className="shrink-0">
                    <span className="font-mono text-[11px] font-semibold tabular-nums">{i + 1}</span>
                  </ThemeIcon>
                  <TextInput
                    aria-label={`Título del paso ${i + 1}`}
                    size="sm"
                    className="min-w-0 flex-1"
                    value={step.title}
                    maxLength={80}
                    onChange={e => setStep(i, { title: e.target.value })}
                    placeholder={i === 0 ? 'Tocá «Nuevo chat»' : 'Qué tiene que hacer'}
                  />
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label="Subir"
                  >
                    <ArrowUp className="size-3.5" />
                  </ActionIcon>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => move(i, 1)}
                    disabled={i === steps.length - 1}
                    aria-label="Bajar"
                  >
                    <ArrowDown className="size-3.5" />
                  </ActionIcon>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => onStepsChange(steps.filter((_, j) => j !== i))}
                    aria-label="Quitar el paso"
                    className="hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </ActionIcon>
                </Group>
                <Textarea
                  aria-label={`Texto del paso ${i + 1}`}
                  size="sm"
                  value={step.text ?? ''}
                  maxLength={400}
                  rows={2}
                  onChange={e => setStep(i, { text: e.target.value })}
                  placeholder="Qué pasa ahí o cómo se usa (opcional)."
                />
                <Group gap="sm" className="gap-y-2">
                  <TextInput
                    aria-label={`Elemento que marca el paso ${i + 1}`}
                    size="sm"
                    list="guide-anchors"
                    className="min-w-0 flex-1"
                    classNames={{ input: 'font-mono text-[12.5px]' }}
                    value={step.target ?? ''}
                    maxLength={60}
                    onChange={e =>
                      setStep(i, {
                        target: e.target.value.toLowerCase().replace(/\s+/g, '-') || null,
                        waitForClick: e.target.value ? step.waitForClick : false,
                      })
                    }
                    placeholder="Elemento a marcar (data-help)"
                  />
                  <Checkbox
                    size="xs"
                    label="Avanza cuando lo toca"
                    checked={step.waitForClick}
                    disabled={!step.target}
                    onChange={e => setStep(i, { waitForClick: e.currentTarget.checked })}
                  />
                </Group>
              </Paper>
            ))}
          </ol>

          <Group gap="sm">
            <Button
              type="button"
              variant="default"
              size="xs"
              disabled={steps.length >= MAX_GUIDE_STEPS}
              onClick={() => onStepsChange([...steps, { ...EMPTY_STEP }])}
              leftSection={<Plus className="size-3.5" />}
            >
              Agregar paso
            </Button>
            <Text size="xs" c="dimmed" className="font-mono tabular-nums">
              {steps.length} de {MAX_GUIDE_STEPS}
            </Text>
          </Group>

          <Text size="xs" c="dimmed" className="leading-relaxed">
            Sin pasos, el aviso solo cuenta la novedad. Cada paso marca un elemento de la pantalla por su{' '}
            <code className="font-mono">data-help</code> (el de la función nueva se agrega en el código, ej.{' '}
            <code className="font-mono">chat-nuevo</code>); sin elemento, el paso se ve en el medio. Si tocarlo abre un
            diálogo o un menú, tildá «Avanza cuando lo toca»: adentro de un diálogo, todos los pasos menos el último
            tienen que avanzar así.
          </Text>
        </>
      )}
    </Paper>
  )
}

/** The preview column's part: the card as the screen shows it, and the guide one step at a time. */
export function ImprovementGuidePreview({
  title,
  summary,
  screen,
  steps,
}: {
  title: string
  summary: string
  screen: string
  steps: ImprovementStep[]
}) {
  const [index, setIndex] = useState(0)
  const ready = steps.filter(step => step.title.trim())
  const current = Math.min(index, Math.max(ready.length - 1, 0))
  const step = ready[current]

  return (
    <>
      <Text fz={11} fw={600} tt="uppercase" lts="0.06em" c="dimmed" mt="xs">
        El aviso en {guideScreenLabel(screen)}
      </Text>
      <AnnouncementCard
        guide={{ title: title || 'Título de la mejora', summary: summary || 'El resumen.', screen, steps: ready }}
        onPlay={() => setIndex(0)}
        onDismiss={() => undefined}
        className="max-w-[420px] shrink-0"
      />
      {step && (
        <>
          <Text fz={11} fw={600} tt="uppercase" lts="0.06em" c="dimmed" mt="xs">
            El paso a paso{step.target ? ` · marca ${step.target}` : ' · en el medio de la pantalla'}
          </Text>
          <GuideCard
            heading={`Novedad en ${guideScreenLabel(screen)}`}
            title={step.title}
            text={step.text}
            index={current}
            total={ready.length}
            onBack={() => setIndex(current - 1)}
            onNext={() => setIndex(current === ready.length - 1 ? 0 : current + 1)}
            className="max-w-[370px] shrink-0"
          />
        </>
      )}
    </>
  )
}
