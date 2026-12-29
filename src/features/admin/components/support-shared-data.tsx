'use client'

import { Fragment, type ReactNode } from 'react'
import { EyeOff } from 'lucide-react'
import { SimpleGrid, Stack, Text } from '@mantine/core'
import { ApiError } from '@/lib/api-client'
import type { InboxConversation } from '@/types/api/inbox'
import type { AdminClientDetail } from '@/types/api/clients'
import type { SolicitudDetail } from '@/types/api/solicitudes'
import type { SupportQuote } from '@/types/api/support-cases'
import type { AdminSiniestroDetail } from '@/services/siniestros.service'
import { useFollowEnd } from '../hooks/use-follow-end'
import { useSharedChatMessages, useSharedData } from '../hooks/use-platform-support'
import { formatDate } from '../lib/asegurados-ui'
import { contactDisplayName, formatPhone, hasContactName } from '../lib/inbox-contact'
import { isSameDay, messageSender, messageTime } from '../lib/inbox-format'
import { EstadoBadge, formatOccurredDate, tipoLabel } from '../lib/siniestros-ui'
import { productLabel } from '../lib/solicitudes-ui'
import { PolizaCard } from './asegurado-sheet'
import { Crossfade } from './crossfade'
import { DayDivider, InboxMessageBubble, InboxNotice } from './inbox-message-bubble'
import { PanelState } from './panel-ui'
import { AdjuntoCard } from './siniestro-sheet'
import { CoveragesList, FieldLabel, LeadExtra, Row } from './solicitud-detail'

const SUPPORT_SHARE_ENDED = 'SUPPORT_SHARE_ENDED'

/** What somebody let support see, as their own panel has it: read only, and only while the permission lasts. */
export function SupportSharedData({ caseId, shareId }: { caseId: number; shareId: number }) {
  const { data, error, isError, refetch } = useSharedData(caseId, shareId)
  // A refusal wins over what was already here: the permission ended, or it was deleted.
  const refused = error instanceof ApiError && (error.status === 403 || error.status === 404)

  if (refused || (isError && !data)) {
    const ended = error instanceof ApiError && error.code === SUPPORT_SHARE_ENDED
    return (
      <PanelState
        kind={refused ? 'empty' : 'error'}
        bare
        icon={refused ? EyeOff : undefined}
        title={
          ended ? 'El permiso para ver esto ya terminó.' : refused ? 'Ya no está disponible.' : 'No se pudo cargar.'
        }
        hint={refused && !ended ? 'Lo borraron, o quien lo compartió dejó de verlo.' : undefined}
        onRetry={refused ? undefined : () => void refetch()}
      />
    )
  }
  if (!data) return <PanelState kind="loading" bare title="Cargando lo que compartió" />

  switch (data.kind) {
    case 'CHAT':
      return <SharedChat caseId={caseId} shareId={shareId} conversation={data.conversation} quotes={data.quotes} />
    case 'CLIENT':
      return <SharedClient client={data.client} />
    case 'CLAIM':
      return <SharedClaim claim={data.claim} />
    default:
      return <SharedRequest request={data.request} quotes={data.quotes} />
  }
}

/** A field as wide as the column, for what does not fit in half of it. Nothing when it is empty, like `Row`. */
function WideRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="col-span-full">
      <Row label={label} value={value} />
    </div>
  )
}

/** The scroll of everything but a chat, which scrolls on its own. */
function Scroller({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <Stack gap="lg">{children}</Stack>
    </div>
  )
}

const yesNo = (value: boolean | null) => (value === null ? 'No quedó registrado' : value ? 'Sí' : 'No')

/** A quote with the data the insurer was asked with: a wrong brand, model or year shows here. */
function QuoteData({ quote }: { quote: SupportQuote }) {
  return (
    <div className="rounded-md border border-line-2 bg-card p-3">
      <div className="flex items-baseline justify-between gap-3">
        <Text size="sm" fw={600}>
          {quote.vehicleLabel ?? productLabel(quote.vehicleType.toLowerCase())}
        </Text>
        <Text size="xs" c="dimmed" className="shrink-0">
          {formatDate(quote.createdAt)}, <span className="font-mono tabular-nums">{messageTime(quote.createdAt)}</span>
        </Text>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px] @xs:grid-cols-3">
        <Datum label="Marca (código)" value={quote.brandCode} mono />
        <Datum label="Modelo (código)" value={quote.modelCode} mono />
        <Datum label="Año" value={String(quote.manufactureYear)} mono />
        <Datum label="0 km" value={yesNo(quote.isZeroKm)} />
        <Datum label="GNC" value={yesNo(quote.hasGnc)} />
        <Datum label="Código postal" value={String(quote.postalCode)} mono />
        <Datum label="Presupuesto" value={String(quote.quoteNumber)} mono />
      </dl>
      {quote.coverages.length > 0 && (
        <details className="mt-2.5">
          <summary className="cursor-pointer text-[12.5px] font-medium text-ember-2">
            Ver las {quote.coverages.length} coberturas
          </summary>
          <div className="mt-2">
            <CoveragesList coverages={quote.coverages} selected="" />
          </div>
        </details>
      )}
    </div>
  )
}

function Datum({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className={mono ? 'font-mono break-words text-ink-2 tabular-nums' : 'break-words text-ink-2'}>{value}</dd>
    </div>
  )
}

const CHAT_STATUS: Record<InboxConversation['status'], string> = {
  open: 'Atendido por el bot',
  pending: 'Esperando a la oficina',
  closed: 'Chat cerrado',
}

/** The Whatsapp conversation itself, live, with what was quoted in it over it. */
function SharedChat({
  caseId,
  shareId,
  conversation,
  quotes,
}: {
  caseId: number
  shareId: number
  conversation: InboxConversation
  quotes: SupportQuote[]
}) {
  const { data: messages, isError } = useSharedChatMessages(caseId, shareId)
  const follow = useFollowEnd(messages?.at(-1)?.id)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-line-2 px-4 py-2.5">
        <Text size="sm" fw={600} truncate>
          {contactDisplayName(conversation)}
        </Text>
        <Text size="xs" c="dimmed">
          {hasContactName(conversation) && (
            <>
              <span className="font-mono tabular-nums">{formatPhone(conversation.waId)}</span> ·{' '}
            </>
          )}
          {conversation.botPaused ? 'Tomado por la oficina' : CHAT_STATUS[conversation.status]}
        </Text>
      </div>
      {quotes.length > 0 && (
        <details
          open
          className="group @container flex max-h-[45%] shrink-0 flex-col border-b border-line-2 bg-secondary/30"
        >
          <summary className="cursor-pointer px-4 py-2 text-[13px] font-semibold text-ink">
            Lo que se cotizó ({quotes.length})
          </summary>
          <div className="flex max-h-[34svh] flex-col gap-2 overflow-y-auto px-4 pb-3">
            {quotes.map(quote => (
              <QuoteData key={quote.id} quote={quote} />
            ))}
          </div>
        </details>
      )}
      <div className="wa flex min-h-0 flex-1 flex-col">
        <div {...follow} className="wa-wallpaper min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <Crossfade swapKey={messages ? 'messages' : 'loading'}>
            <div className="flex flex-col px-[5%] pt-2 pb-3">
              {!messages && !isError && <InboxNotice>Cargando el chat…</InboxNotice>}
              {!messages && isError && <InboxNotice tone="warning">No se pudo cargar el chat.</InboxNotice>}
              {messages?.length === 0 && <InboxNotice>Este chat ya no tiene mensajes guardados.</InboxNotice>}
              {messages?.map((message, index) => {
                const previous = messages[index - 1]
                const newDay = !previous || !isSameDay(previous.createdAt, message.createdAt)
                return (
                  <Fragment key={message.id}>
                    {newDay && <DayDivider iso={message.createdAt} />}
                    <InboxMessageBubble
                      message={message}
                      first={newDay || messageSender(previous) !== messageSender(message)}
                      highlight=""
                      flash={false}
                    />
                  </Fragment>
                )
              })}
            </div>
          </Crossfade>
        </div>
      </div>
    </div>
  )
}

function SharedRequest({ request, quotes }: { request: SolicitudDetail; quotes: SupportQuote[] }) {
  const lead = request.kind === 'lead'
  const contact = lead
    ? { name: request.contactName, phone: request.phone, email: request.email }
    : {
        name: [request.applicantFirstName, request.applicantLastName].filter(Boolean).join(' '),
        phone: request.applicantPhone,
        email: request.applicantEmail,
      }
  return (
    <Scroller>
      <section>
        <div className="mb-2">
          <FieldLabel component="h3">Contacto</FieldLabel>
        </div>
        <SimpleGrid cols={2} spacing="xs" className="grid-flow-dense">
          <Row label="Nombre" value={contact.name} />
          <Row label="Teléfono" value={contact.phone} />
          <WideRow label="Email" value={contact.email} />
          {lead && <Row label="Canal" value={request.channel === 'WHATSAPP' ? 'WhatsApp' : 'Web'} />}
          <Row label="Recibida" value={formatDate(request.createdAt)} />
        </SimpleGrid>
      </section>
      <section>
        <div className="mb-2">
          <FieldLabel component="h3">Qué pidió</FieldLabel>
        </div>
        {lead ? (
          <LeadExtra data={request} />
        ) : (
          <Stack gap="md">
            <SimpleGrid cols={2} spacing="xs">
              <Row label="Cobertura elegida" value={request.selectedCoverage} />
              <Row label="Pago" value={request.paymentMethod} />
            </SimpleGrid>
            {quotes.length === 0 && <CoveragesList coverages={request.coverages} selected={request.selectedCoverage} />}
          </Stack>
        )}
      </section>
      {quotes.length > 0 && (
        <section className="@container flex flex-col gap-2">
          <FieldLabel component="h3">Lo que se cotizó</FieldLabel>
          {quotes.map(quote => (
            <QuoteData key={quote.id} quote={quote} />
          ))}
        </section>
      )}
      <Row label="Notas de la oficina" value={request.notes} />
    </Scroller>
  )
}

function SharedClient({ client }: { client: AdminClientDetail }) {
  return (
    <Scroller>
      <SimpleGrid cols={2} spacing="xs" className="grid-flow-dense">
        <Row label="Nombre" value={`${client.firstName} ${client.lastName}`} />
        <Row label="DNI" value={client.dni} />
        <Row label="Teléfono" value={client.phone} />
        <Row label="Localidad" value={client.city} />
        <WideRow label="Email" value={client.email} />
      </SimpleGrid>
      <section className="flex flex-col gap-2">
        <FieldLabel component="h3">Pólizas ({client.policies.length})</FieldLabel>
        {client.policies.length === 0 && (
          <Text size="sm" c="dimmed">
            No tiene pólizas cargadas.
          </Text>
        )}
        {client.policies.map(policy => (
          <PolizaCard key={policy.id} poliza={policy} showProducer />
        ))}
      </section>
    </Scroller>
  )
}

function SharedClaim({ claim }: { claim: AdminSiniestroDetail }) {
  const vehicle = claim.policy.vehicle
  return (
    <Scroller>
      <div className="flex items-start justify-between gap-3">
        <Text fw={600}>
          Siniestro <span className="font-mono tabular-nums">#{claim.id}</span> · {tipoLabel(claim.type)}
        </Text>
        <EstadoBadge estado={claim.status} className="shrink-0" />
      </div>
      <SimpleGrid cols={2} spacing="xs" className="grid-flow-dense">
        <Row label="Cliente" value={`${claim.client.firstName} ${claim.client.lastName}`} />
        <Row label="DNI" value={claim.client.dni} />
        <Row label="Teléfono" value={claim.client.phone} />
        <Row label="Fecha del hecho" value={formatOccurredDate(claim.occurredAt)} />
        <Row
          label="Póliza"
          value={
            <>
              #{claim.policy.certificateNumber} · <span className="capitalize">{claim.policy.company}</span>
            </>
          }
        />
        <Row label="Vehículo" value={vehicle && [vehicle.brand, vehicle.model].filter(Boolean).join(' ')} />
        <Row label="Patente" value={vehicle?.licensePlate} />
        <Row label="N° de la compañía" value={claim.insurerClaimNumber} />
        <Row label="Recibido" value={formatDate(claim.createdAt)} />
      </SimpleGrid>
      <Row label="Descripción" value={<span className="whitespace-pre-wrap">{claim.description}</span>} />
      {claim.attachments && claim.attachments.length > 0 && (
        <section className="flex flex-col gap-2">
          <FieldLabel component="h3">Adjuntos</FieldLabel>
          <SimpleGrid cols={2} spacing="xs">
            {claim.attachments.map(file => (
              <AdjuntoCard key={file.filename} adjunto={file} />
            ))}
          </SimpleGrid>
        </section>
      )}
    </Scroller>
  )
}
