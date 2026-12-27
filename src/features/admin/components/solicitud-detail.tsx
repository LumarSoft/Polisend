'use client'

import { useState } from 'react'
import { FileText, MessageCircle, ClipboardList } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Group, Paper, SimpleGrid, Skeleton, Stack, Tabs, Text, Textarea, ThemeIcon } from '@mantine/core'
import { WhatsAppIcon } from '@/components/ui/brand-icons'
import { cn } from '@/lib/utils'
import type {
  CotizacionCoverageView,
  LeadDetail,
  SolicitudDetail,
  SolicitudKind,
  SolicitudListItem,
  SolicitudStatus,
} from '@/types/api/solicitudes'
import { adjuntoUrl, type Adjunto } from '@/services/siniestros.service'
import { useSolicitud } from '../hooks/use-solicitudes'
import { useSolicitudActions } from '../hooks/use-solicitud-actions'
import { usePanelBrand } from '../hooks/use-panel-brand'
import { viewPhoto } from '../lib/photo-viewer'
import { buildSolicitudWhatsappUrl, productLabel, STATUS_LABELS, STATUS_ORDER, timeAgo } from '../lib/solicitudes-ui'
import { SolicitudIcon } from './solicitud-icon'
import { StatusPill } from './solicitud-status-pill'
import { SolicitudChat } from './solicitud-chat'
import { Crossfade } from './crossfade'
import { FadeImage } from './fade-image'
import { TabsList } from './tabs-list'

interface SolicitudDetailViewProps {
  target: { kind: SolicitudKind; id: number }
  known?: SolicitudListItem
  onClose: () => void
}

type DetailTab = 'datos' | 'chat'

const TABS: { value: DetailTab; label: string; icon: typeof ClipboardList }[] = [
  { value: 'datos', label: 'Datos', icon: ClipboardList },
  { value: 'chat', label: 'Chat', icon: MessageCircle },
]

/**
 * The full solicitud detail: header (product + status) and two tabs — the data
 * grid with status selector and internal notes, and the WhatsApp chat the
 * request came from. Rendered inside the dialog modal.
 */
export function SolicitudDetailView({ target, known, onClose }: Readonly<SolicitudDetailViewProps>) {
  const { data, isLoading } = useSolicitud(target.kind, target.id)
  const [tab, setTab] = useState<DetailTab>('datos')
  const productType = data ? detailProductType(data) : known?.productType
  const createdAt = data?.createdAt ?? known?.createdAt
  const status = data?.status ?? known?.status

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Group
        component="header"
        align="flex-start"
        gap="sm"
        wrap="nowrap"
        px="md"
        py="sm"
        pr={48}
        className="border-b border-line-2"
      >
        <SolicitudIcon kind={target.kind} size={40} />
        <div className="min-w-0 flex-1">
          <Text component="h2" fz={16} fw={600} lts="-0.01em">
            {productType ? productLabel(productType) : 'Solicitud de cotización'}
          </Text>
          <Text size="xs" c="dimmed" mt={2}>
            {createdAt
              ? `${target.kind === 'lead' ? 'Lead / asesor' : 'Cotización online'} · ${timeAgo(createdAt)}`
              : '…'}
          </Text>
        </div>
        {status && <StatusPill status={status} className="mt-0.5" />}
      </Group>

      <Tabs value={tab} onChange={value => value && setTab(value as DetailTab)} className="shrink-0">
        <TabsList grow px="md">
          {TABS.map(t => (
            <Tabs.Tab
              key={t.value}
              value={t.value}
              leftSection={<t.icon className="size-3.5" />}
              className="touch:h-[44px] touch:text-[14.5px]"
            >
              {t.label}
            </Tabs.Tab>
          ))}
        </TabsList>
      </Tabs>

      <Crossfade swapKey={isLoading || !data ? 'loading' : tab} fill>
        {isLoading || !data ? (
          <Stack gap="md" p="md">
            <Skeleton h={20} w={160} radius="md" />
            <Skeleton h={20} w={224} radius="md" />
            <Skeleton h={80} radius="md" />
          </Stack>
        ) : tab === 'chat' ? (
          <SolicitudChat data={data} active />
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            {/* Keyed by id so the editor remounts with fresh state per solicitud,
              initializing from the loaded data without a syncing effect. */}
            <SolicitudEditor key={`${target.kind}-${target.id}`} data={data} target={target} onClose={onClose} />
          </div>
        )}
      </Crossfade>
    </div>
  )
}

/** `wide`: a long value, on a phone the whole row for itself. */
function Row({ label, value, wide }: { label: string; value: React.ReactNode; wide?: boolean }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <Paper withBorder radius="md" px="sm" py={8} className={cn('min-w-0 break-words', wide && 'max-sm:col-span-2')}>
      <FieldLabel>{label}</FieldLabel>
      <Text size="sm" mt={2}>
        {value}
      </Text>
    </Paper>
  )
}

/** The small uppercase title of a field or a section of the detail. */
function FieldLabel({ children, component = 'span' }: { children: React.ReactNode; component?: 'span' | 'h3' }) {
  return (
    <Text component={component} size="xs" c="dimmed" tt="uppercase" fw={600} lts="0.06em" display="block">
      {children}
    </Text>
  )
}

function SolicitudEditor({
  data,
  target,
  onClose,
}: Readonly<{ data: SolicitudDetail; target: { kind: SolicitudKind; id: number }; onClose: () => void }>) {
  const { update } = useSolicitudActions()
  const brand = usePanelBrand()
  const [status, setStatus] = useState<SolicitudStatus>(data.status)
  const [notes, setNotes] = useState(data.notes ?? '')

  const handleSave = () => {
    update.mutate(
      { kind: target.kind, id: target.id, data: { status, notes } },
      {
        onSuccess: () => {
          toast.success('Solicitud actualizada')
          onClose()
        },
        onError: () => toast.error('No se pudo guardar. Intentá de nuevo.'),
      },
    )
  }

  const contactName = data.kind === 'lead' ? data.contactName : fullName(data)
  const contactPhone = data.kind === 'lead' ? data.phone : data.applicantPhone
  const whatsappUrl = buildSolicitudWhatsappUrl(contactPhone, contactName, detailProductType(data), brand.signature)

  return (
    <Stack gap="lg" p="md" className="mx-auto max-w-2xl">
      <section>
        <div className="mb-2">
          <FieldLabel component="h3">Datos de contacto</FieldLabel>
        </div>
        <SimpleGrid cols={2} spacing="xs" className="grid-flow-dense">
          <Row label="Contacto" value={contactName} />
          <Row label="Teléfono" value={contactPhone} />
          <Row label="Email" value={data.kind === 'lead' ? data.email : data.applicantEmail} wide />
          {data.kind === 'lead' && <Row label="Canal" value={data.channel === 'WHATSAPP' ? 'WhatsApp' : 'Web'} />}
        </SimpleGrid>
        {whatsappUrl && (
          <Button
            component="a"
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            color="green"
            mt="sm"
            leftSection={<WhatsAppIcon className="size-4" />}
            className="w-full touch:h-[44px] sm:w-auto"
          >
            Hablar por WhatsApp
          </Button>
        )}
      </section>

      <section>
        <div className="mb-2">
          <FieldLabel component="h3">Detalle de la cobertura</FieldLabel>
        </div>
        {data.kind === 'lead' ? (
          <LeadExtra data={data} />
        ) : (
          <Stack gap="md">
            <SimpleGrid cols={2} spacing="xs" className="grid-flow-dense">
              <Row label="Cobertura elegida" value={data.selectedCoverage} />
              <Row label="N° presupuesto" value={data.quote.quoteNumber} />
              <Row label="Vehículo" value={`${data.quote.vehicleType} ${data.quote.manufactureYear}`} />
              <Row label="CP" value={data.quote.postalCode} />
              <Row label="Documento" value={`${data.applicantDocType} ${data.applicantDocNumber}`} />
              <Row label="Dirección" value={data.applicantAddress} wide />
              <Row label="Pago" value={data.paymentMethod} />
            </SimpleGrid>
            <CoveragesList coverages={data.coverages} selected={data.selectedCoverage} />
          </Stack>
        )}
      </section>

      <Stack component="section" data-help="solicitud-gestion" gap="xs">
        <FieldLabel component="h3">Estado</FieldLabel>
        <Group gap={6}>
          {STATUS_ORDER.map(s => (
            <Button
              key={s}
              size="compact-sm"
              variant={status === s ? 'light' : 'default'}
              aria-pressed={status === s}
              fw={500}
              className="touch:h-[44px] touch:flex-1 touch:px-2 touch:text-[14px]"
              onClick={() => setStatus(s)}
            >
              {STATUS_LABELS[s]}
            </Button>
          ))}
        </Group>
      </Stack>

      <Textarea
        id="solicitud-notes"
        label="Notas internas"
        value={notes}
        onChange={e => setNotes(e.target.value)}
        rows={4}
        maxLength={2000}
        placeholder="Anotá el seguimiento de esta solicitud…"
        size="sm"
      />

      {/* On a phone, clear of the assistant's round button, which floats over the record. */}
      <Group justify="flex-end" className="max-sm:pb-16">
        <Button
          type="button"
          data-help="solicitud-guardar"
          className="touch:h-[44px] max-sm:w-full"
          onClick={handleSave}
          loading={update.isPending}
        >
          Guardar cambios
        </Button>
      </Group>
    </Stack>
  )
}

const ars = (n: number) => n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })

/** All quoted coverages with their prices — the same figures shown to the client. */
function CoveragesList({ coverages, selected }: { coverages: CotizacionCoverageView[]; selected: string }) {
  if (!coverages || coverages.length === 0) return null
  return (
    <Stack gap="xs">
      <FieldLabel>Coberturas cotizadas (mismos precios que vio el cliente)</FieldLabel>
      <Stack gap="xs">
        {coverages.map(c => {
          const isSel = c.code === selected
          const prices = c.paymentOptions.map(p => p.premium).filter(p => p > 0)
          const best = prices.length ? Math.min(...prices) : null
          return (
            <Paper
              key={c.code}
              withBorder
              radius="md"
              px="sm"
              py={8}
              className={isSel ? 'border-ember-ring bg-ember-soft' : undefined}
            >
              <Group justify="space-between" gap="xs" wrap="nowrap">
                <Text size="sm" fw={500}>
                  Cobertura {c.code}
                  {isSel ? ' · elegida' : ''}
                </Text>
                {best !== null && (
                  <Text size="sm" fw={600} className="font-mono whitespace-nowrap tabular-nums">
                    {ars(best)}
                    <Text span size="xs" fw={400} c="dimmed">
                      {' '}
                      /mes
                    </Text>
                  </Text>
                )}
              </Group>
              {c.paymentOptions.length > 1 && (
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-muted-foreground">
                  {c.paymentOptions.map((p, i) => (
                    <span key={`${p.name}-${i}`}>
                      {p.name}:{' '}
                      <span className="font-mono tabular-nums">
                        {ars(p.premium)}
                        {p.installments > 1 ? ` (${p.installments}×${ars(p.installmentValue)})` : ''}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </Paper>
          )
        })}
      </Stack>
    </Stack>
  )
}

function fullName(d: { applicantFirstName: string; applicantLastName: string | null }): string {
  return `${d.applicantFirstName} ${d.applicantLastName ?? ''}`.trim()
}

function detailProductType(d: SolicitudDetail): string {
  return d.kind === 'lead' ? d.productType : d.quote.vehicleType.toLowerCase()
}

// Readable labels for the fields the WhatsApp bot stores on a quoted-coverage lead.
const PAYLOAD_LABELS: Record<string, string> = {
  cobertura: 'Cobertura elegida',
  vehiculo: 'Vehículo',
  anio: 'Año',
  codigoPostal: 'Código postal',
  precio: 'Precio desde',
  gnc: 'GNC',
  ceroKm: '0 km',
  dni: 'DNI',
}

// Documents the customer sends over WhatsApp to take out the coverage.
const DOC_LABELS: Record<string, string> = {
  dni_frente: 'DNI (frente)',
  dni_dorso: 'DNI (dorso)',
  tarjeta: 'Tarjeta verde o azul',
  // Requests taken before the tarjeta could be either color.
  tarjeta_azul: 'Tarjeta azul',
  // Asked instead of the tarjeta when the customer does not have it.
  titulo: 'Título del vehículo',
  certificado_no_rodamiento: 'Certificado de no rodamiento',
  foto_vehiculo: 'Foto del vehículo',
  tarjeta_gnc: 'Tarjeta de GNC',
  documento: 'Documento',
}

type LeadAdjunto = Adjunto & { tipo?: string }

function leadAdjuntos(payload: Record<string, unknown> | null): LeadAdjunto[] {
  const list = payload?.adjuntos
  return Array.isArray(list)
    ? list.filter((a): a is LeadAdjunto => !!a && typeof (a as { url?: unknown }).url === 'string')
    : []
}

function LeadDocument({ adjunto }: { adjunto: LeadAdjunto }) {
  const url = adjuntoUrl(adjunto)
  const label = (adjunto.tipo && DOC_LABELS[adjunto.tipo]) || adjunto.originalName
  const isImage = adjunto.mimeType?.startsWith('image/')
  return (
    <Paper
      component="a"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={isImage ? viewPhoto : undefined}
      data-help="solicitud-adjunto"
      withBorder
      radius="md"
      p={8}
      className="group flex flex-col gap-1.5 transition-colors hover:border-ember-ring hover:bg-ember-soft"
    >
      {isImage ? (
        <FadeImage src={url} alt={label} data-shared="photo" className="aspect-[4/3] w-full rounded-sm object-cover" />
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center rounded-sm bg-secondary">
          <ThemeIcon variant="light" color="gray" size={32} radius="sm">
            <FileText className="size-4" />
          </ThemeIcon>
        </div>
      )}
      <Text size="xs" fw={500} c="dimmed" truncate px={4} className="group-hover:text-ember-2">
        {label}
      </Text>
    </Paper>
  )
}

/** More characters than fit in half a phone. */
const LONG_VALUE = 20

function LeadExtra({ data }: { data: LeadDetail }) {
  const documents = leadAdjuntos(data.payload)
  const entries = Object.entries(data.payload ?? {}).filter(([k, v]) => k !== 'adjuntos' && v !== null && v !== '')
  return (
    <Stack gap="xs">
      {data.selectedPlan && (
        <Row
          label="Plan elegido"
          value={`${data.selectedPlan.name} · ${data.selectedPlan.monthlyPrice.toLocaleString('es-AR', {
            style: 'currency',
            currency: 'ARS',
            maximumFractionDigits: 0,
          })} / mes`}
        />
      )}
      {entries.length > 0 ? (
        <SimpleGrid cols={2} spacing="xs" className="grid-flow-dense">
          {entries.map(([k, v]) => (
            <Row key={k} label={PAYLOAD_LABELS[k] ?? k} value={String(v)} wide={String(v).length > LONG_VALUE} />
          ))}
        </SimpleGrid>
      ) : (
        !data.selectedPlan && (
          <Text size="sm" c="dimmed">
            Sin datos adicionales — el cliente pidió que lo contacten.
          </Text>
        )
      )}
      {documents.length > 0 && (
        <Stack gap="xs">
          <FieldLabel>Documentación enviada por WhatsApp</FieldLabel>
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
            {documents.map((a, i) => (
              <LeadDocument key={`${a.url}-${i}`} adjunto={a} />
            ))}
          </SimpleGrid>
        </Stack>
      )}
    </Stack>
  )
}
