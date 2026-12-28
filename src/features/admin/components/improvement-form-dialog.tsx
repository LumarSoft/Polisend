'use client'

import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button, Group, Select, Text, TextInput, Textarea } from '@mantine/core'
import {
  IMPROVEMENT_AREAS,
  IMPROVEMENT_AREA_LABEL,
  type ImprovementArea,
  type ImprovementRequest,
  type PlatformImprovement,
} from '@/types/api/improvements'
import type { OrganizationSummary } from '@/types/api/organizations'
import { usePlatformImprovementActions } from '../hooks/use-improvements'
import { useOrganizations } from '../hooks/use-organizations'
import { ImprovementCard } from './improvement-card'
import { ImprovementGuideFields, ImprovementGuidePreview } from './improvement-guide-fields'
import { PanelState } from './panel-ui'
import { Modal } from './panel-modal'

interface ImprovementFormDialogProps {
  /** Null = new improvement. */
  improvement: PlatformImprovement | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Mantine's Select takes no empty value: «Todas» goes as this one. */
const ALL_ORGANIZATIONS = 'all'

function todayYmd(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
}

/** The organization a new improvement is for by default: the one with the most clients (the real tenant). */
function defaultOrganizationId(organizations: OrganizationSummary[] | undefined): number | null {
  const active = (organizations ?? []).filter(o => o.isActive)
  if (active.length === 0) return null
  return active.reduce((best, o) => (o.counts.clients > best.counts.clients ? o : best)).id
}

function initialForm(
  improvement: PlatformImprovement | null,
  organizations?: OrganizationSummary[],
): ImprovementRequest {
  return {
    title: improvement?.title ?? '',
    summary: improvement?.summary ?? '',
    beforeText: improvement?.beforeText ?? '',
    afterText: improvement?.afterText ?? '',
    example: improvement?.example ?? '',
    area: improvement?.area ?? 'BOT',
    releasedOn: improvement ? (improvement.releasedOn?.slice(0, 10) ?? null) : todayYmd(),
    producerId: improvement ? improvement.producerId : defaultOrganizationId(organizations),
    screen: improvement?.screen ?? null,
    steps: improvement?.steps ?? [],
  }
}

/** What is sent: no screen = no announcement and no guide; steps trimmed, the element only if given. */
function guidePayload(form: ImprovementRequest): Pick<ImprovementRequest, 'screen' | 'steps'> {
  const steps = form.screen ? (form.steps ?? []) : []
  return {
    screen: form.screen,
    steps: steps.length
      ? steps.map(step => ({
          title: step.title.trim(),
          text: step.text?.trim() || null,
          target: step.target?.trim() || null,
          waitForClick: !!step.target?.trim() && step.waitForClick,
        }))
      : null,
  }
}

function ImprovementForm({
  improvement,
  organizations,
  onDone,
}: {
  improvement: PlatformImprovement | null
  organizations: OrganizationSummary[] | undefined
  onDone: () => void
}) {
  const { create, update } = usePlatformImprovementActions()
  const [form, setForm] = useState<ImprovementRequest>(() => initialForm(improvement, organizations))
  const pending = create.isPending || update.isPending
  const isPublished = !!improvement?.publishedAt

  const set = <K extends keyof ImprovementRequest>(key: K, value: ImprovementRequest[K]) =>
    setForm(f => ({ ...f, [key]: value }))

  const save = (published: boolean) => {
    if (!form.title.trim() || !form.summary.trim()) {
      toast.error('Completá el título y el resumen.')
      return
    }
    if (form.screen && (form.steps ?? []).some(step => !step.title.trim())) {
      toast.error('Cada paso del paso a paso necesita su título.')
      return
    }
    const data = { ...form, ...guidePayload(form), published }
    const callbacks = {
      onSuccess: () => {
        toast.success(published ? 'Mejora publicada' : 'Borrador guardado')
        onDone()
      },
      onError: () => toast.error('No se pudo guardar. Intentá de nuevo.'),
    }
    if (improvement) update.mutate({ id: improvement.id, data }, callbacks)
    else create.mutate(data, callbacks)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    save(isPublished)
  }

  const preview = {
    id: improvement?.id ?? 0,
    ...form,
    beforeText: form.beforeText.trim() || null,
    afterText: form.afterText.trim() || null,
    example: form.example.trim() || null,
    releasedOn: form.releasedOn ? `${form.releasedOn}T00:00:00.000Z` : null,
    publishedAt: improvement?.publishedAt ?? null,
    ...guidePayload(form),
  }

  return (
    <form onSubmit={handleSubmit} className="grid min-h-0 flex-1 gap-0 overflow-hidden lg:grid-cols-2">
      <div className="flex min-h-0 flex-col gap-3.5 overflow-y-auto p-4">
        <TextInput
          id="improvement-title"
          label="Título"
          size="sm"
          data-autofocus
          value={form.title}
          maxLength={140}
          onChange={e => set('title', e.target.value)}
          placeholder="El bot responde lo que le piden desde el primer mensaje"
        />
        <Textarea
          id="improvement-summary"
          label="Resumen"
          size="sm"
          value={form.summary}
          maxLength={500}
          rows={2}
          onChange={e => set('summary', e.target.value)}
          placeholder="Una o dos oraciones que expliquen el cambio."
        />
        <div className="grid gap-3.5 sm:grid-cols-3">
          <Select
            id="improvement-area"
            label="Área"
            size="sm"
            allowDeselect={false}
            value={form.area}
            onChange={value => value && set('area', value as ImprovementArea)}
            data={IMPROVEMENT_AREAS.map(a => ({ value: a, label: IMPROVEMENT_AREA_LABEL[a] }))}
          />
          <TextInput
            id="improvement-date"
            label="Fecha"
            size="sm"
            type="date"
            classNames={{ input: 'font-mono tabular-nums' }}
            value={form.releasedOn ?? ''}
            onChange={e => set('releasedOn', e.target.value || null)}
          />
          <Select
            id="improvement-org"
            label="Organización"
            size="sm"
            allowDeselect={false}
            value={form.producerId == null ? ALL_ORGANIZATIONS : String(form.producerId)}
            onChange={value => set('producerId', value && value !== ALL_ORGANIZATIONS ? Number(value) : null)}
            data={[
              { value: ALL_ORGANIZATIONS, label: 'Todas' },
              ...(organizations ?? []).map(o => ({ value: String(o.id), label: o.name })),
            ]}
          />
        </div>
        <Textarea
          id="improvement-before"
          label="Antes (opcional)"
          size="sm"
          value={form.beforeText}
          maxLength={5000}
          rows={3}
          onChange={e => set('beforeText', e.target.value)}
          placeholder="Qué pasaba antes del cambio."
        />
        <Textarea
          id="improvement-after"
          label="Ahora (opcional)"
          size="sm"
          value={form.afterText}
          maxLength={5000}
          rows={3}
          onChange={e => set('afterText', e.target.value)}
          placeholder="Qué pasa ahora."
        />
        <Textarea
          id="improvement-example"
          label="Ejemplo (opcional)"
          size="sm"
          value={form.example}
          maxLength={5000}
          rows={4}
          onChange={e => set('example', e.target.value)}
          placeholder={
            'Cliente: Hola, me pasás mi póliza\nNICO: ¡Hola! Pasame el DNI del titular…\n(El bot no responde)'
          }
          classNames={{ input: 'font-mono text-[12.5px]' }}
          inputWrapperOrder={['label', 'input', 'description']}
          description="Un mensaje por línea, con quién habla adelante (Cliente:, NICO:, Oficina:). Entre paréntesis, una aclaración."
        />
        <ImprovementGuideFields
          screen={form.screen}
          steps={form.steps ?? []}
          onScreenChange={screen => set('screen', screen)}
          onStepsChange={steps => set('steps', steps)}
        />
      </div>

      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto border-t border-line-2 bg-secondary/40 p-4 lg:border-t-0 lg:border-l">
        <Text fz={11} fw={600} tt="uppercase" lts="0.06em" c="dimmed">
          Así lo van a ver en el panel
        </Text>
        <ImprovementCard improvement={preview} />
        {form.screen && (
          <ImprovementGuidePreview
            title={form.title}
            summary={form.summary}
            screen={form.screen}
            steps={form.steps ?? []}
          />
        )}
        <Group justify="flex-end" gap="xs" mt="auto" pt="xs">
          {isPublished ? (
            <Button type="submit" loading={pending}>
              Guardar cambios
            </Button>
          ) : (
            <>
              <Button type="button" variant="default" disabled={pending} onClick={() => save(false)}>
                Guardar borrador
              </Button>
              <Button type="button" loading={pending} onClick={() => save(true)}>
                Guardar y publicar
              </Button>
            </>
          )}
        </Group>
      </div>
    </form>
  )
}

export function ImprovementFormDialog({ improvement, open, onOpenChange }: ImprovementFormDialogProps) {
  const { data: organizations, isLoading } = useOrganizations(open)

  return (
    <Modal.Root
      opened={open}
      onClose={() => onOpenChange(false)}
      centered
      size={1024}
      classNames={{ content: 'flex max-h-[92vh] flex-col overflow-hidden' }}
    >
      <Modal.Overlay />
      <Modal.Content radius="md">
        <Modal.Header className="items-start border-b border-line-2" px="md" py="sm">
          <div className="min-w-0">
            <Modal.Title fz={16} fw={600}>
              {improvement ? 'Editar mejora' : 'Nueva mejora'}
            </Modal.Title>
            <Text size="sm" c="dimmed" mt={2}>
              Escribila para la oficina, sin términos técnicos. Mientras sea borrador solo la ves vos.
            </Text>
          </div>
          <Modal.CloseButton />
        </Modal.Header>
        <Modal.Body p={0} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {open && !isLoading ? (
            <ImprovementForm
              key={improvement?.id ?? 'new'}
              improvement={improvement}
              organizations={organizations}
              onDone={() => onOpenChange(false)}
            />
          ) : (
            <PanelState kind="loading" bare />
          )}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
