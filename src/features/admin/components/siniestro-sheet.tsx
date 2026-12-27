'use client'

import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CalendarDays, Car, FileText, Paperclip } from 'lucide-react'
import {
  Avatar,
  Button,
  Group,
  Modal,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core'
import { cn } from '@/lib/utils'
import { ApiError } from '@/lib/api-client'
import {
  adjuntoUrl,
  type AdminSiniestroDetail,
  type Adjunto,
  type SiniestroEstado,
} from '@/services/siniestros.service'
import { formatDate, initials } from '../lib/asegurados-ui'
import { viewPhoto } from '../lib/photo-viewer'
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
import { RECORD_CLOSE, useRecordDialog } from '../hooks/use-record-dialog'
import { useWhileOpen } from '../hooks/use-while-open'
import { ClaimCoverageBanner } from './claim-coverage-banner'
import { useAssistantRecord } from '../context/assistant-context'
import { AskAssistantButton } from './assistant-launcher'
import { Crossfade } from './crossfade'
import { FadeImage } from './fade-image'

interface SiniestroSheetProps {
  siniestroId: number | null
  /** The claim as the list it opens from has it: the header shows it while the rest loads. */
  known?: AdminSiniestroDetail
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

/** `wide`: a long value, on a phone the whole row for itself. */
function Field({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <Paper withBorder radius="md" px="sm" py={8} className={cn('min-w-0 break-words', wide && 'max-sm:col-span-2')}>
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
        <Text fz={16} fw={600} lh={1.3} className={cn(mono && 'font-mono tracking-wider tabular-nums')}>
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
      onClick={isImage ? viewPhoto : undefined}
      data-help="siniestro-adjunto"
      withBorder
      radius="md"
      px="sm"
      py={8}
      className="group flex items-center gap-2.5 transition-colors hover:border-ember-ring hover:bg-ember-soft"
    >
      {isImage ? (
        <FadeImage
          src={url}
          alt={adjunto.originalName}
          data-shared="photo"
          className="size-10 shrink-0 rounded-sm object-cover"
        />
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

const NEXT_STEPS = { question: '¿Qué falta para avanzar con este siniestro?', label: 'Próximos pasos' }

/** Which claim it is. Its state is the one picked below, saved or not. */
function SiniestroHeader({
  siniestro,
  estado,
  phone,
}: {
  siniestro: AdminSiniestroDetail
  estado: SiniestroEstado
  phone: boolean
}) {
  const { firstName, lastName } = siniestro.client
  return (
    <Group
      component="header"
      justify="space-between"
      align="flex-start"
      gap="sm"
      wrap="nowrap"
      px="md"
      py="sm"
      pr={48}
      className="shrink-0 border-b border-line-2"
    >
      <Group gap="sm" align="flex-start" wrap="nowrap" className="min-w-0">
        <Avatar size={40} radius="xl" color="violet" variant="light" data-shared="mark" className="shrink-0">
          <span className="text-[14px] font-semibold">{initials(firstName, lastName)}</span>
        </Avatar>
        <div className="min-w-0">
          <Text component="h2" fz={16} fw={600} lh={1.3}>
            Siniestro <span className="font-mono tabular-nums">#{siniestro.id}</span> · {tipoLabel(siniestro.type)}
          </Text>
          <Text size="xs" c="dimmed" mt={2}>
            {firstName} {lastName} · Recibido el{' '}
            <span className="font-mono tabular-nums">{formatDate(siniestro.createdAt)}</span>
          </Text>
          {!phone && <AskAssistantButton {...NEXT_STEPS} className="mt-2.5" />}
        </div>
      </Group>
      <EstadoBadge estado={estado} className="mt-0.5 shrink-0" />
    </Group>
  )
}

// Loaded content. State is initialized straight from props and the component is
// remounted (via `key={siniestro.id}`) whenever a different claim is opened, so
// there's no state-syncing effect.
function SiniestroContent({
  siniestro,
  estado,
  onEstadoChange,
  phone,
}: {
  siniestro: AdminSiniestroDetail
  estado: SiniestroEstado
  onEstadoChange: (estado: SiniestroEstado) => void
  phone: boolean
}) {
  const update = useUpdateAdminSiniestro(siniestro.id)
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
  // With no room for both, the time goes below with its dot.
  const fechaHecho = formatOccurredDate(siniestro.occurredAt) + (hora ? ` ·\u00a0${hora}` : '')

  return (
    <>
      {/* ── Body (scrollable) ──────────────────────────────────── */}
      {/* On a phone the assistant's round button floats over its end. */}
      <div className={cn('min-h-0 flex-1 overflow-y-auto px-4 py-4', phone && 'pb-24')}>
        <Stack gap="lg" className="mx-auto max-w-2xl">
          {phone && <AskAssistantButton {...NEXT_STEPS} className="h-[44px] w-full justify-center text-[14px]" />}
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
            <SimpleGrid cols={2} spacing="xs" className="grid-flow-dense">
              <Field label="Cliente" value={`${siniestro.client.firstName} ${siniestro.client.lastName}`} />
              <Field label="DNI" value={mono(siniestro.client.dni)} />
              <Field label="Teléfono" value={mono(siniestro.client.phone)} />
              <Field label="Email" value={siniestro.client.email ?? '—'} wide />
              <Field
                label="Póliza"
                value={
                  <>
                    <span className="font-mono tabular-nums">#{siniestro.policy.certificateNumber}</span> ·{' '}
                    {siniestro.policy.company}
                  </>
                }
              />
              <Field label="Vehículo" value={vehiculoLabel} wide />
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
              <SimpleGrid cols={2} spacing="xs">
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
            {/* Equal widths, never narrower than the name: what does not fit goes to a second row. No dot on a phone. */}
            <div className="flex flex-wrap gap-1.5">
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
                    className="min-w-max flex-1 touch:h-[44px] max-sm:px-1.5"
                    classNames={{ section: 'max-sm:hidden' }}
                    onClick={() => onEstadoChange(opt)}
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
            </div>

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
              className="touch:h-[44px]"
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

function ClaimSkeleton() {
  return (
    <>
      <Skeleton h={96} radius="md" />
      <Skeleton h={128} radius="md" />
    </>
  )
}

/** The claim itself: loading, not found or with its data. Lives as long as the dialog is on screen. */
function SiniestroRecord({
  siniestroId,
  known,
  phone,
  onClose,
}: {
  siniestroId: number
  known: AdminSiniestroDetail | undefined
  phone: boolean
  onClose: () => void
}) {
  const { data: siniestro, isLoading, isFetching, isError, error, refetch } = useAdminSiniestro(siniestroId)
  const invalidReference = !isReference(siniestroId)
  const notFound = invalidReference || (error instanceof ApiError && error.status === 404)
  const failed = invalidReference || isError || (!isLoading && !isFetching && !siniestro)
  // The state picked and not saved yet, which the header shows too.
  const [picked, setPicked] = useState<SiniestroEstado | null>(null)
  const claim = failed ? undefined : (siniestro ?? known)
  const failure = notFound ? 'Siniestro no encontrado' : 'No se pudo cargar el siniestro'

  return (
    <>
      {/* The dialog's name: only one, outside what fades (Mantine drops it when a second title unmounts). */}
      <Modal.Title className="sr-only">
        {failed ? failure : claim ? `Siniestro #${claim.id} · ${tipoLabel(claim.type)}` : 'Cargando siniestro'}
      </Modal.Title>
      <Crossfade swapKey={failed ? 'error' : claim ? 'record' : 'loading'} fill>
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
        ) : claim ? (
          <>
            <SiniestroHeader siniestro={claim} estado={picked ?? claim.status} phone={phone} />
            <Crossfade swapKey={siniestro ? 'ready' : 'loading'} fill>
              {siniestro ? (
                <SiniestroContent
                  key={siniestro.id}
                  siniestro={siniestro}
                  estado={picked ?? siniestro.status}
                  onEstadoChange={setPicked}
                  phone={phone}
                />
              ) : (
                <Stack gap="md" p="lg">
                  <ClaimSkeleton />
                </Stack>
              )}
            </Crossfade>
          </>
        ) : (
          <Stack gap="md" p="lg">
            <Skeleton h={24} w={224} radius="md" />
            <ClaimSkeleton />
          </Stack>
        )}
      </Crossfade>
    </>
  )
}

export function SiniestroSheet({ siniestroId, known, onClose }: SiniestroSheetProps) {
  // Closing takes a moment: the claim stays until the dialog is gone.
  const shownId = useLastPresent(siniestroId)
  const shownKnown = useWhileOpen(known, siniestroId !== null)
  const { root, surfaceRef, close, phone, height } = useRecordDialog(siniestroId !== null, onClose)
  useAssistantRecord(siniestroId !== null && isReference(siniestroId) ? { kind: 'siniestro', id: siniestroId } : null)

  return (
    <Modal.Root {...root} size={672} classNames={{ content: cn('relative flex flex-col overflow-hidden', height) }}>
      <Modal.Overlay />
      <Modal.Content ref={surfaceRef} data-shared-surface="dialog">
        <Modal.CloseButton className={RECORD_CLOSE} iconSize={20} aria-label="Cerrar" />
        <Modal.Body p={0} className="flex min-h-0 flex-1 flex-col">
          {shownId !== null && (
            <SiniestroRecord key={shownId} siniestroId={shownId} known={shownKnown} phone={phone} onClose={close} />
          )}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
