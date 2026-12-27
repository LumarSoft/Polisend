'use client'

import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CalendarDays, Car, FileText, Paperclip } from 'lucide-react'
import { Button, Group, Modal, Paper, SimpleGrid, Skeleton, Stack, Text, TextInput, ThemeIcon } from '@mantine/core'
import { cn } from '@/lib/utils'
import { ApiError } from '@/lib/api-client'
import {
  adjuntoUrl,
  type AdminSiniestroDetail,
  type Adjunto,
  type SiniestroEstado,
} from '@/services/siniestros.service'
import { formatDate } from '../lib/asegurados-ui'
import {
  ESTADO_META,
  ESTADO_ORDER,
  EstadoBadge,
  formatOccurredDate,
  occurredHour,
  tipoLabel,
} from '../lib/siniestros-ui'
import { useAdminSiniestro, useUpdateAdminSiniestro } from '../hooks/use-admin-siniestro'
import { useLastPresent } from '../hooks/use-last-present'
import { ClaimCoverageBanner } from './claim-coverage-banner'
import { useAssistantRecord } from '../context/assistant-context'
import { AskAssistantButton } from './assistant-launcher'
import { Crossfade, listState } from './crossfade'

interface SiniestroSheetProps {
  siniestroId: number | null
  onClose: () => void
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text
      component="h3"
      size="xs"
      c="dimmed"
      tt="uppercase"
      fw={600}
      lts="0.06em"
      mb={8}
      className="flex items-center gap-1.5"
    >
      {children}
    </Text>
  )
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <Paper withBorder radius="md" px="sm" py={8}>
      <Text size="xs" c="dimmed" tt="uppercase" fw={600} lts="0.06em">
        {label}
      </Text>
      <Text size="sm" mt={2}>
        {value}
      </Text>
    </Paper>
  )
}

function KeyFact({ icon, label, value, mono }: { icon: ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <Paper withBorder radius="md" px="md" py="sm" className="flex items-center gap-3 border-ember-ring bg-ember-soft">
      <ThemeIcon variant="light" size={32} radius="sm">
        {icon}
      </ThemeIcon>
      <div className="min-w-0">
        <Text size="xs" tt="uppercase" fw={600} lts="0.06em" className="text-ember-2">
          {label}
        </Text>
        <Text fz={16} fw={600} truncate className={cn(mono && 'font-mono tracking-wider tabular-nums')}>
          {value}
        </Text>
      </div>
    </Paper>
  )
}

function AdjuntoCard({ adjunto }: { adjunto: Adjunto }) {
  const url = adjuntoUrl(adjunto)
  const isImage = adjunto.mimeType.startsWith('image/')

  return (
    <Paper
      component="a"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      withBorder
      radius="md"
      px="sm"
      py={8}
      className="group flex items-center gap-2.5 transition-colors hover:border-ember-ring hover:bg-ember-soft"
    >
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={adjunto.originalName} className="size-10 shrink-0 rounded-sm object-cover" />
      ) : (
        <ThemeIcon variant="light" color="gray" size={40} radius="sm">
          <FileText className="size-4" />
        </ThemeIcon>
      )}
      <Text size="xs" truncate className="min-w-0 flex-1 text-ink-3 group-hover:text-ember-2">
        {adjunto.originalName}
      </Text>
    </Paper>
  )
}

// Loaded content. State is initialized straight from props and the component is
// remounted (via `key={siniestro.id}`) whenever a different claim is opened, so
// there's no state-syncing effect.
function SiniestroContent({ siniestro }: { siniestro: AdminSiniestroDetail }) {
  const update = useUpdateAdminSiniestro(siniestro.id)
  const [estado, setEstado] = useState<SiniestroEstado>(siniestro.status)
  const [nro, setNro] = useState(siniestro.insurerClaimNumber ?? '')

  const dirty = estado !== siniestro.status || nro.trim() !== (siniestro.insurerClaimNumber ?? '')

  const handleSave = () => {
    update.mutate(
      { status: estado, insurerClaimNumber: nro.trim() },
      {
        onSuccess: () => toast.success('Siniestro actualizado'),
        onError: () => toast.error('No se pudo actualizar el siniestro'),
      },
    )
  }

  const vehiculo = siniestro.policy.vehicle
  const vehiculoLabel = vehiculo ? [vehiculo.brand, vehiculo.model].filter(Boolean).join(' ') : ''
  const hora = occurredHour(siniestro.description)
  const fechaHecho = formatOccurredDate(siniestro.occurredAt) + (hora ? ` · ${hora}` : '')

  return (
    <>
      {/* ── Header ─────────────────────────────────────────────── */}
      <Group
        component="header"
        justify="space-between"
        align="flex-start"
        gap="sm"
        wrap="nowrap"
        px="md"
        py="sm"
        pr={48}
        className="border-b border-line-2"
      >
        <div className="min-w-0">
          <Text component="h2" fz={16} fw={600} lh={1.3}>
            Siniestro <span className="font-mono tabular-nums">#{siniestro.id}</span> · {tipoLabel(siniestro.type)}
          </Text>
          <Text size="xs" c="dimmed" mt={2}>
            Recibido el <span className="font-mono tabular-nums">{formatDate(siniestro.createdAt)}</span>
          </Text>
          <AskAssistantButton
            question="¿Qué falta para avanzar con este siniestro?"
            label="Próximos pasos"
            className="mt-2.5"
          />
        </div>
        <EstadoBadge estado={estado} className="mt-0.5 shrink-0" />
      </Group>

      {/* ── Body (scrollable) ──────────────────────────────────── */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <Stack gap="lg" className="mx-auto max-w-2xl">
          <ClaimCoverageBanner check={siniestro.coverageCheck} />

          <SimpleGrid cols={{ base: 1, sm: vehiculo ? 2 : 1 }} spacing="xs">
            {vehiculo && (
              <KeyFact
                icon={<Car className="size-4" />}
                label="Patente"
                value={vehiculo.licensePlate || 'Sin patente cargada'}
                mono={!!vehiculo.licensePlate}
              />
            )}
            <KeyFact icon={<CalendarDays className="size-4" />} label="Fecha del hecho" value={fechaHecho} mono />
          </SimpleGrid>

          <section>
            <SectionTitle>Asegurado y póliza</SectionTitle>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
              <Field label="Cliente" value={`${siniestro.client.firstName} ${siniestro.client.lastName}`} />
              <Field label="DNI" value={mono(siniestro.client.dni)} />
              <Field label="Teléfono" value={mono(siniestro.client.phone)} />
              <Field label="Email" value={siniestro.client.email ?? '—'} />
              <Field
                label="Póliza"
                value={
                  <>
                    <span className="font-mono tabular-nums">#{siniestro.policy.certificateNumber}</span> ·{' '}
                    {siniestro.policy.company}
                  </>
                }
              />
              <Field label="Vehículo" value={vehiculoLabel} />
            </SimpleGrid>
          </section>

          <section>
            <SectionTitle>Descripción</SectionTitle>
            <Paper withBorder radius="md" px="sm" py="xs">
              <Text size="sm" lh={1.6} className="whitespace-pre-wrap text-ink-3">
                {siniestro.description}
              </Text>
            </Paper>
          </section>

          {siniestro.attachments && siniestro.attachments.length > 0 && (
            <section>
              <SectionTitle>
                <Paperclip className="size-3" />
                Adjuntos ({siniestro.attachments.length})
              </SectionTitle>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
                {siniestro.attachments.map(a => (
                  <AdjuntoCard key={a.filename} adjunto={a} />
                ))}
              </SimpleGrid>
            </section>
          )}

          {/* ── Gestión ──────────────────────────────────────────── */}
          <Paper
            component="section"
            data-help="siniestro-gestion"
            withBorder
            radius="md"
            p="md"
            className="bg-secondary/20"
          >
            <SectionTitle>Gestión del reclamo</SectionTitle>

            <Text size="xs" c="dimmed" mb={6}>
              Estado
            </Text>
            <SimpleGrid cols={3} spacing={6}>
              {ESTADO_ORDER.map(opt => {
                const active = estado === opt
                const meta = ESTADO_META[opt]
                return (
                  <Button
                    key={opt}
                    type="button"
                    size="sm"
                    variant={active ? 'light' : 'default'}
                    color={active ? meta.color : undefined}
                    aria-pressed={active}
                    fw={500}
                    onClick={() => setEstado(opt)}
                    leftSection={
                      <span
                        className="size-1.5 rounded-full"
                        style={{ background: `var(--mantine-color-${meta.color}-filled)` }}
                      />
                    }
                  >
                    {meta.label}
                  </Button>
                )
              })}
            </SimpleGrid>

            <TextInput
              id="nro-compania"
              label="N° de siniestro de la compañía"
              mt="md"
              size="sm"
              value={nro}
              onChange={e => setNro(e.target.value)}
              placeholder="Cargar tras presentarlo en Triunfo"
              maxLength={50}
              classNames={{ input: 'font-mono tabular-nums', label: 'text-[12px] font-normal text-muted-foreground' }}
            />

            <Button
              type="button"
              data-help="siniestro-guardar"
              mt="md"
              fullWidth
              disabled={!dirty}
              loading={update.isPending}
              onClick={handleSave}
            >
              Guardar cambios
            </Button>
          </Paper>
        </Stack>
      </div>
    </>
  )
}

/** A number (DNI, phone) in the panel's mono digits; empty stays empty so the field hides. */
function mono(value: string | null | undefined) {
  return value ? <span className="font-mono tabular-nums">{value}</span> : value
}

function isReference(id: number): boolean {
  return Number.isInteger(id) && id > 0
}

/** The claim itself: loading, not found or with its data. Lives as long as the dialog is on screen. */
function SiniestroRecord({ siniestroId, onClose }: { siniestroId: number; onClose: () => void }) {
  const { data: siniestro, isLoading, isFetching, isError, error, refetch } = useAdminSiniestro(siniestroId)
  const invalidReference = !isReference(siniestroId)
  const notFound = invalidReference || (error instanceof ApiError && error.status === 404)
  const failed = invalidReference || isError || (!isLoading && !isFetching && !siniestro)
  const failure = notFound ? 'Siniestro no encontrado' : 'No se pudo cargar el siniestro'

  return (
    <>
      {/* The dialog's name: only one, outside what fades (Mantine drops it when a second title unmounts). */}
      <Modal.Title className="sr-only">
        {failed
          ? failure
          : siniestro
            ? `Siniestro #${siniestro.id} · ${tipoLabel(siniestro.type)}`
            : 'Cargando siniestro'}
      </Modal.Title>
      <Crossfade swapKey={listState({ isLoading: !siniestro, isError: failed })} fill>
        {failed ? (
          <Stack gap="md" p="lg" role="alert">
            <Text component="h2" fz={16} fw={600}>
              {failure}
            </Text>
            <Text size="sm" c="dimmed">
              {notFound
                ? 'La referencia no corresponde a un siniestro disponible. Podés cerrar esta ventana y revisar la novedad.'
                : 'Hubo un problema al consultar el detalle. Podés volver a intentarlo.'}
            </Text>
            <Group gap="xs">
              {!notFound && (
                <Button size="sm" disabled={isFetching} onClick={() => void refetch()}>
                  Reintentar
                </Button>
              )}
              <Button size="sm" variant="default" onClick={onClose}>
                Cerrar
              </Button>
            </Group>
          </Stack>
        ) : !siniestro ? (
          <Stack gap="md" p="lg">
            <Skeleton h={24} w={224} radius="md" />
            <Skeleton h={96} radius="md" />
            <Skeleton h={128} radius="md" />
          </Stack>
        ) : (
          <SiniestroContent key={siniestro.id} siniestro={siniestro} />
        )}
      </Crossfade>
    </>
  )
}

export function SiniestroSheet({ siniestroId, onClose }: SiniestroSheetProps) {
  // Closing takes a moment: the claim stays until the dialog is gone.
  const shownId = useLastPresent(siniestroId)
  useAssistantRecord(siniestroId !== null && isReference(siniestroId) ? { kind: 'siniestro', id: siniestroId } : null)

  return (
    <Modal.Root
      opened={siniestroId !== null}
      onClose={onClose}
      centered
      size={672}
      classNames={{ content: 'relative flex max-h-[88vh] flex-col overflow-hidden' }}
    >
      <Modal.Overlay />
      <Modal.Content>
        <Modal.CloseButton className="absolute top-3 right-3 z-10" aria-label="Cerrar" />
        <Modal.Body p={0} className="flex min-h-0 flex-1 flex-col">
          {shownId !== null && <SiniestroRecord key={shownId} siniestroId={shownId} onClose={onClose} />}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
