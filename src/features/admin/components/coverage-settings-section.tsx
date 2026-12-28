'use client'

import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Save, Star } from 'lucide-react'
import { toast } from 'sonner'
import { ActionIcon, Alert, Badge, Button, Group, Paper, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { cn } from '@/lib/utils'
import type { CoverageSetting, UpdateCoverageSettingRequest } from '@/types/api/coverage-settings'
import { useCoverageSettings, useCoverageSettingsActions } from '../hooks/use-coverage-settings'
import { SuperAdminOnlyNote } from './super-admin-only-note'
import { PanelState } from './panel-ui'
import { Modal } from './panel-modal'

const rangeLabel = (from: number | null, to: number | null): string | null => {
  if (from === null && to === null) return null
  if (from !== null && to !== null) return `${from}–${to}`
  if (from !== null) return `${from} en adelante`
  return `hasta ${to}`
}

const yearLabel = (coverage: CoverageSetting): string | null => {
  const range = rangeLabel(coverage.yearFrom, coverage.yearTo)
  return range && `Años ${range}`
}

const recommendedLabel = (coverage: CoverageSetting): string => {
  const range = rangeLabel(coverage.highlightYearFrom ?? null, coverage.highlightYearTo ?? null)
  return range ? `Recomendada ${range}` : 'Recomendada'
}

const parseLines = (value: string): string[] =>
  value
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)

const parseYear = (value: string): number | null => {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const year = Number(trimmed)
  return Number.isInteger(year) ? year : null
}

interface EditDialogProps {
  coverage: CoverageSetting
  saving: boolean
  onClose: () => void
  onSave: (data: UpdateCoverageSettingRequest) => void
}

function EditCoverageDialog({ coverage, saving, onClose, onSave }: Readonly<EditDialogProps>) {
  const [name, setName] = useState(coverage.name)
  const [tagline, setTagline] = useState(coverage.tagline ?? '')
  const [benefits, setBenefits] = useState(coverage.benefits.join('\n'))
  const [exclusions, setExclusions] = useState(coverage.exclusions.join('\n'))
  const [highlighted, setHighlighted] = useState(coverage.highlighted)
  const [yearFrom, setYearFrom] = useState(coverage.yearFrom?.toString() ?? '')
  const [yearTo, setYearTo] = useState(coverage.yearTo?.toString() ?? '')
  const [highlightFrom, setHighlightFrom] = useState(coverage.highlightYearFrom?.toString() ?? '')
  const [highlightTo, setHighlightTo] = useState(coverage.highlightYearTo?.toString() ?? '')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      toast.error('El nombre no puede quedar vacío')
      return
    }
    const recommendedFrom = highlighted ? parseYear(highlightFrom) : null
    const recommendedTo = highlighted ? parseYear(highlightTo) : null
    if (recommendedFrom !== null && recommendedTo !== null && recommendedFrom > recommendedTo) {
      toast.error('En "Recomendada", el año desde no puede ser mayor que el año hasta')
      return
    }
    onSave({
      name: name.trim(),
      tagline: tagline.trim(),
      benefits: parseLines(benefits),
      exclusions: parseLines(exclusions),
      highlighted,
      yearFrom: parseYear(yearFrom),
      yearTo: parseYear(yearTo),
      highlightYearFrom: recommendedFrom,
      highlightYearTo: recommendedTo,
    })
  }

  return (
    <Modal opened onClose={onClose} centered size={512} title={<Text fw={600}>Cobertura {coverage.code}</Text>}>
      <Text size="sm" c="dimmed" mb="md">
        Así se muestra esta cobertura en el cotizador de la web y en el asistente de WhatsApp.
      </Text>

      {coverage.needsReview && (
        <Alert variant="light" color="yellow" radius="md" mb="md" styles={{ message: { fontSize: 12 } }}>
          Todavía no se ofrece a los clientes: nadie confirmó qué cubre este código. Cargá qué incluye y qué no, y al
          guardar empieza a aparecer en las cotizaciones.
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextInput
          id="coverage-name"
          label="Nombre"
          value={name}
          maxLength={80}
          onChange={e => setName(e.target.value)}
        />

        <TextInput
          id="coverage-tagline"
          label="Bajada"
          value={tagline}
          maxLength={160}
          placeholder="Ej.: RC + incendio total"
          onChange={e => setTagline(e.target.value)}
        />

        <Textarea
          id="coverage-benefits"
          label="Beneficios"
          value={benefits}
          rows={5}
          onChange={e => setBenefits(e.target.value)}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          description="Uno por línea. Máximo 12."
        />

        <Textarea
          id="coverage-exclusions"
          label="No incluye"
          value={exclusions}
          rows={3}
          placeholder="Ej.: Destrucción total por accidente"
          onChange={e => setExclusions(e.target.value)}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          description="Uno por línea. Es lo que distingue coberturas parecidas (por ejemplo, B y B1)."
        />

        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-2 gap-3">
            <TextInput
              id="coverage-year-from"
              label="Año desde"
              value={yearFrom}
              inputMode="numeric"
              placeholder="Sin límite"
              onChange={e => setYearFrom(e.target.value)}
              classNames={{ input: 'font-mono tabular-nums' }}
            />
            <TextInput
              id="coverage-year-to"
              label="Año hasta"
              value={yearTo}
              inputMode="numeric"
              placeholder="Sin límite"
              onChange={e => setYearTo(e.target.value)}
              classNames={{ input: 'font-mono tabular-nums' }}
            />
          </div>
          <Text size="xs" c="dimmed">
            Dejalos vacíos para que aplique a todos los años del vehículo.
          </Text>
        </div>

        <Button
          type="button"
          variant={highlighted ? 'filled' : 'default'}
          onClick={() => setHighlighted(!highlighted)}
          justify="flex-start"
          leftSection={<Star className={cn('size-4', highlighted && 'fill-current')} />}
        >
          {highlighted ? 'Recomendada ("La más elegida")' : 'Marcar como recomendada ("La más elegida")'}
        </Button>

        {highlighted && (
          <div className="flex flex-col gap-1">
            <div className="grid grid-cols-2 gap-3">
              <TextInput
                id="coverage-highlight-from"
                label="Recomendada desde el año"
                value={highlightFrom}
                inputMode="numeric"
                placeholder="Sin límite"
                onChange={e => setHighlightFrom(e.target.value)}
                classNames={{ input: 'font-mono tabular-nums' }}
              />
              <TextInput
                id="coverage-highlight-to"
                label="Recomendada hasta el año"
                value={highlightTo}
                inputMode="numeric"
                placeholder="Sin límite"
                onChange={e => setHighlightTo(e.target.value)}
                classNames={{ input: 'font-mono tabular-nums' }}
              />
            </div>
            <Text size="xs" c="dimmed">
              Para autos de esos años aparece primera y con el distintivo, en la web y en WhatsApp. Por ejemplo, desde
              2010 para recomendarla a autos 2010 en adelante. Vacíos: recomendada para todos los años.
            </Text>
          </div>
        )}

        <Group justify="flex-end" gap="xs" mt="xs">
          <Button type="button" variant="default" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving} leftSection={<Save className="size-4" />}>
            Guardar
          </Button>
        </Group>
      </form>
    </Modal>
  )
}

export function CoverageSettingsSection({ canEdit }: { canEdit: boolean }) {
  const { data: coverages, isLoading } = useCoverageSettings()
  const { update, reorder } = useCoverageSettingsActions()
  const [editing, setEditing] = useState<CoverageSetting | null>(null)

  const handleSave = (data: UpdateCoverageSettingRequest) => {
    if (!editing) return
    update.mutate(
      { id: editing.id, data },
      {
        onSuccess: () => {
          toast.success('Cobertura actualizada')
          setEditing(null)
        },
        onError: () => toast.error('No se pudo guardar la cobertura'),
      },
    )
  }

  const toggleActive = (coverage: CoverageSetting) => {
    update.mutate(
      { id: coverage.id, data: { isActive: !coverage.isActive } },
      {
        onSuccess: () => toast.success(coverage.isActive ? 'Cobertura oculta' : 'Cobertura visible'),
        onError: () => toast.error('No se pudo cambiar la visibilidad'),
      },
    )
  }

  // Swaps a coverage with its neighbour and persists the whole list, so the
  // resulting order is exactly what the screen shows.
  const move = (index: number, direction: -1 | 1) => {
    if (!coverages) return
    const target = index + direction
    if (target < 0 || target >= coverages.length) return

    const next = [...coverages]
    ;[next[index], next[target]] = [next[target], next[index]]

    reorder.mutate(
      { items: next.map((coverage, position) => ({ id: coverage.id, sortOrder: (position + 1) * 10 })) },
      { onError: () => toast.error('No se pudo reordenar') },
    )
  }

  return (
    <Paper withBorder radius="md" p="md">
      <Text component="h2" fz={14} fw={600}>
        Coberturas de automotor
      </Text>
      <Text fz={13} c="dimmed" mt={4}>
        Qué coberturas ve el cliente al cotizar, en qué orden y con qué texto. Las coberturas aparecen solas la primera
        vez que Triunfo las cotiza — no se crean a mano. Qué coberturas ofrece Triunfo para cada vehículo y año lo
        decide Triunfo; acá se elige cuáles de esas mostrar. Una cobertura nueva no se ofrece hasta que se carga qué
        incluye y qué no. Las de motos se eligen aparte, más abajo.
      </Text>

      <Stack gap="xs" mt="md">
        {!canEdit && <SuperAdminOnlyNote />}
        <fieldset disabled={!canEdit} className="contents">
          {isLoading && <PanelState kind="loading" bare />}

          {!isLoading && coverages?.length === 0 && (
            <PanelState
              kind="empty"
              title="Todavía no se registró ninguna cobertura. Van a aparecer acá en cuanto se haga la primera cotización."
              bare
            />
          )}

          {coverages && coverages.length > 0 && (
            <ul className="divide-y divide-line-2 overflow-hidden rounded-md border border-line-2">
              {coverages.map((coverage, index) => (
                <li
                  key={coverage.id}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2',
                    !(coverage.isActive && !coverage.needsReview) && 'bg-muted/40 opacity-70',
                  )}
                >
                  <div className="flex flex-col">
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      disabled={index === 0 || reorder.isPending}
                      onClick={() => move(index, -1)}
                      aria-label="Subir"
                      title="Subir"
                    >
                      <ArrowUp className="size-3.5" />
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="sm"
                      disabled={index === (coverages?.length ?? 0) - 1 || reorder.isPending}
                      onClick={() => move(index, 1)}
                      aria-label="Bajar"
                      title="Bajar"
                    >
                      <ArrowDown className="size-3.5" />
                    </ActionIcon>
                  </div>

                  <Badge variant="light" color="gray" size="sm" radius="sm" ff="monospace" tt="none">
                    {coverage.code}
                  </Badge>

                  <div className="min-w-0 flex-1">
                    <Group gap={6} wrap="wrap">
                      <Text size="sm" fw={500} truncate>
                        {coverage.name}
                      </Text>
                      {coverage.highlighted && (
                        <Badge
                          variant="light"
                          color="violet"
                          size="sm"
                          radius="sm"
                          leftSection={<Star className="size-3 fill-current" />}
                        >
                          {recommendedLabel(coverage)}
                        </Badge>
                      )}
                      {coverage.needsReview ? (
                        <Badge variant="light" color="yellow" size="sm" radius="sm">
                          Falta cargar qué cubre · no se ofrece
                        </Badge>
                      ) : (
                        !coverage.isConfigured && (
                          <Badge variant="light" color="gray" size="sm" radius="sm">
                            Sin configurar
                          </Badge>
                        )
                      )}
                      {yearLabel(coverage) && (
                        <Badge variant="light" color="gray" size="sm" radius="sm" className="tabular-nums">
                          {yearLabel(coverage)}
                        </Badge>
                      )}
                      {!coverage.isActive && (
                        <Badge variant="light" color="gray" size="sm" radius="sm">
                          Oculta
                        </Badge>
                      )}
                    </Group>
                    {coverage.tagline && (
                      <Text size="xs" c="dimmed" truncate>
                        {coverage.tagline}
                      </Text>
                    )}
                  </div>

                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => toggleActive(coverage)}
                    disabled={update.isPending}
                    aria-label={coverage.isActive ? 'Ocultar' : 'Mostrar'}
                    title={coverage.isActive ? 'Ocultar' : 'Mostrar'}
                  >
                    {coverage.isActive ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </ActionIcon>

                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    onClick={() => setEditing(coverage)}
                    aria-label="Editar"
                    title="Editar"
                  >
                    <Pencil className="size-4" />
                  </ActionIcon>
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      </Stack>

      {editing && (
        <EditCoverageDialog
          coverage={editing}
          saving={update.isPending}
          onClose={() => setEditing(null)}
          onSave={handleSave}
        />
      )}
    </Paper>
  )
}
