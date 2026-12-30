'use client'

import { ReceiptText } from 'lucide-react'
import { Badge, Group, Select, type SelectProps } from '@mantine/core'
import {
  MATTER_LABELS,
  MATTER_STATUS_LABELS,
  type MatterCategory,
  type MatterStatus,
  type NovedadItem,
} from '@/types/api/novedades'
import { useNovedadesActions } from '../hooks/use-novedades-actions'
import { formatDate } from '../lib/asegurados-ui'
import { BlockedClaimBadge } from './blocked-claim-badge'

// What a matter shows and lets change, the same in the list of Asuntos pendientes and in the matter open.

export const MATTER_CATEGORY_OPTIONS = Object.entries(MATTER_LABELS).map(([value, label]) => ({ value, label }))
export const MATTER_STATUS_OPTIONS = Object.entries(MATTER_STATUS_LABELS).map(([value, label]) => ({ value, label }))

type MatterSelectProps = { matter: NovedadItem } & Omit<SelectProps, 'data' | 'value' | 'onChange' | 'allowDeselect'>

export function MatterCategorySelect({ matter, ...props }: MatterSelectProps) {
  const { updateMatter } = useNovedadesActions()
  return (
    <Select
      aria-label={`Categoría de ${matter.title}`}
      {...props}
      data={MATTER_CATEGORY_OPTIONS}
      allowDeselect={false}
      value={matter.category}
      onChange={value => value && updateMatter(matter, { category: value as MatterCategory })}
    />
  )
}

export function MatterStatusSelect({ matter, ...props }: MatterSelectProps) {
  const { updateMatter } = useNovedadesActions()
  return (
    <Select
      aria-label={`Estado de ${matter.title}`}
      {...props}
      data={MATTER_STATUS_OPTIONS}
      allowDeselect={false}
      value={matter.status}
      onChange={value => value && updateMatter(matter, { status: value as MatterStatus })}
    />
  )
}

/** What the matter carries besides its text; nothing when it carries none. */
export function MatterBadges({ matter }: { matter: NovedadItem }) {
  if (!matter.blockedClaimReason && !matter.paymentProofAt) return null
  return (
    <Group gap={6} mt={6}>
      {matter.blockedClaimReason && <BlockedClaimBadge reason={matter.blockedClaimReason} />}
      {matter.paymentProofAt && <PaymentProofBadge at={matter.paymentProofAt} />}
    </Group>
  )
}

/** "30/12/2026 · 16:39" */
export function MatterMoment({ at }: { at: string }) {
  return (
    <span className="font-mono tabular-nums">
      {formatDate(at)} ·{' '}
      {new Date(at).toLocaleTimeString('es-AR', {
        hour: '2-digit',
        minute: '2-digit',
      })}
    </span>
  )
}

/** The bot passed the client on without saying why. */
export const MATTER_WITHOUT_TEXT = 'Pidió atención de un asesor. Revisar la conversación para precisar el motivo.'

function PaymentProofBadge({ at }: { at: string }) {
  const when = new Date(at)
  return (
    <Badge
      title={`Último comprobante: ${formatDate(at)} ${when.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`}
      variant="light"
      color="yellow"
      size="sm"
      radius="sm"
      tt="none"
      fw={500}
      leftSection={<ReceiptText className="size-3 shrink-0" aria-hidden />}
      className="shrink-0"
    >
      Comprobante de pago · pasarlo a la compañía
    </Badge>
  )
}
