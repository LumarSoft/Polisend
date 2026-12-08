import { Badge } from '@mantine/core'
import type { SiniestroEstado } from '@/services/siniestros.service'

export const TIPO_LABELS: Record<string, string> = {
  auto: 'Auto',
  hogar: 'Hogar',
  robo: 'Robo',
  otro: 'Otro',
}

export function tipoLabel(tipo: string): string {
  return TIPO_LABELS[tipo] ?? tipo
}

/**
 * The day of the incident. It is stored as a calendar date at midnight UTC
 * ("2026-11-09" → 2026-11-09T00:00:00Z), so it is formatted in UTC: in
 * Argentina's time zone it would show the day before.
 */
export function formatOccurredDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** The time of the incident, from the "Hora: …" line the bot writes into the description. */
export function occurredHour(description: string): string | null {
  const hour = /^Hora:\s*(.+)$/im.exec(description)?.[1]?.trim()
  return hour || null
}

export const ESTADO_ORDER: SiniestroEstado[] = ['pending', 'in_progress', 'resolved']

interface EstadoMeta {
  label: string
  /** Mantine color of the status badge and the selected status button. */
  color: 'yellow' | 'blue' | 'green'
}

export const ESTADO_META: Record<SiniestroEstado, EstadoMeta> = {
  pending: { label: 'Pendiente', color: 'yellow' },
  in_progress: { label: 'En proceso', color: 'blue' },
  resolved: { label: 'Resuelto', color: 'green' },
}

export function EstadoBadge({ estado, className }: { estado: SiniestroEstado; className?: string }) {
  const meta = ESTADO_META[estado]
  return (
    <Badge variant="light" color={meta.color} size="sm" radius="sm" className={className}>
      {meta.label}
    </Badge>
  )
}
