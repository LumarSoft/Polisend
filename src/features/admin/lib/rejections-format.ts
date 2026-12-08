import type { Rejection, RejectionStatus } from '@/types/api/rejections'

/** Rows the office can still send or mark: never sent, left out, or failed. */
const OPEN: RejectionStatus[] = ['READY', 'SKIPPED', 'FAILED']

export const isOpen = (row: Rejection): boolean => OPEN.includes(row.status)
export const canSend = (row: Rejection): boolean => isOpen(row) && row.waId !== null

/** Mantine colors of the badges; `violet` is the panel's accent (ember), see PanelMantineProvider. */
const TONES = {
  ready: 'violet',
  muted: 'gray',
  busy: 'blue',
  ok: 'green',
  bad: 'red',
} as const

/** The badge of a row: what happened with its notice. */
export function statusLabel(row: Rejection): { text: string; color: (typeof TONES)[keyof typeof TONES] } {
  switch (row.status) {
    case 'READY':
      return { text: 'Para enviar', color: TONES.ready }
    case 'SENDING':
      return { text: 'Enviando…', color: TONES.busy }
    case 'SENT':
      // Meta took it; only its later callbacks say the client got it.
      if (row.readAt) return { text: 'Leído', color: TONES.ok }
      if (row.deliveredAt) return { text: 'Entregado', color: TONES.ok }
      return { text: 'Enviado, sin entregar', color: TONES.busy }
    case 'MARKED':
      return { text: 'Avisado a mano', color: TONES.ok }
    case 'FAILED':
      return { text: row.sentAt ? 'No se entregó' : 'No se envió', color: TONES.bad }
    case 'SKIPPED':
      if (row.skipReason === 'NO_PHONE') return { text: 'Sin WhatsApp', color: TONES.muted }
      if (row.skipReason === 'ALREADY_PAID') return { text: 'Ya pagada', color: TONES.muted }
      return { text: 'Ya avisado', color: TONES.muted }
  }
}

/** Counts for the summary of an import. */
export function summarize(rows: Rejection[]) {
  const count = (test: (row: Rejection) => boolean) => rows.filter(test).length
  return {
    ready: count(row => row.status === 'READY'),
    paid: count(row => row.skipReason === 'ALREADY_PAID' && isOpen(row)),
    noPhone: count(row => row.waId === null && isOpen(row)),
    notified: count(row => row.skipReason === 'ALREADY_NOTIFIED' && isOpen(row)),
    sending: count(row => row.status === 'SENDING'),
    sent: count(row => row.status === 'SENT' || row.status === 'MARKED'),
    // Meta took them but has not said the client got them.
    undelivered: count(row => row.status === 'SENT' && !row.deliveredAt),
    failed: count(row => row.status === 'FAILED'),
    replied: count(row => row.reply != null),
    // Sent by the bot and the client has not written since: the ones to follow up.
    unanswered: count(isUnanswered),
  }
}

/** A notice the bot sent that the client has not answered yet (one marked by hand has no chat to read). */
export function isUnanswered(row: Rejection): boolean {
  return row.status === 'SENT' && row.conversationId !== null && row.reply === null
}

const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 })

export const formatMoney = (amount: number): string => money.format(amount)

/** "2026-09-28" → "28/09/2026". */
export function formatDay(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-')
  return `${day}/${month}/${year}`
}

/** "entregado 20/10 15:24" or "leído …": what Meta said became of a sent notice. */
export function deliveryNote(row: { deliveredAt: string | null; readAt: string | null }): string | null {
  if (row.readAt) return `leído ${formatMoment(row.readAt)}`
  if (row.deliveredAt) return `entregado ${formatMoment(row.deliveredAt)}`
  return null
}

/** "20/10 15:24" in local time. */
export function formatMoment(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** "+54 9 341 555-0001" from a WhatsApp id, for reading at a glance. */
export function formatWaId(waId: string): string {
  const match = waId.match(/^549(\d{3})(\d{3,4})(\d{4})$/)
  return match ? `+54 9 ${match[1]} ${match[2]}-${match[3]}` : `+${waId}`
}

/** "VISA DEBITO ··7017" or "Nacion Argentina ··6025": which account or card bounced. */
export function paymentMeans(row: Rejection): string {
  const entity = row.entity
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toUpperCase())
  return row.accountLast4 ? `${entity} ··${row.accountLast4}` : entity
}
