import type { SolicitudStatus } from '@/types/api/solicitudes'

export const PRODUCT_LABELS: Record<string, string> = {
  auto: 'Auto',
  moto: 'Moto',
  bici: 'Bici / Monopatín',
  comercio: 'Comercio',
  praxis: 'Praxis',
  personas: 'Personas',
  bolso: 'Bolso',
  hogar: 'Hogar',
}

export function productLabel(productType: string): string {
  return PRODUCT_LABELS[productType] ?? productType
}

export const STATUS_LABELS: Record<SolicitudStatus, string> = {
  NEW: 'Nueva',
  CONTACTED: 'Contactada',
  CLOSED: 'Cerrada',
}

export const STATUS_ORDER: SolicitudStatus[] = ['NEW', 'CONTACTED', 'CLOSED']

/** Mantine color of the status badge. */
export const STATUS_COLOR: Record<SolicitudStatus, 'violet' | 'blue' | 'gray'> = {
  NEW: 'violet',
  CONTACTED: 'blue',
  CLOSED: 'gray',
}

/**
 * Pre-filled WhatsApp link to follow up on a solicitud. Returns null when there is
 * no usable phone number. The greeting references the requested product and is
 * signed with the organization's name (`signature`, empty = unsigned).
 */
export function buildSolicitudWhatsappUrl(
  phone: string | null,
  contactName: string,
  productType: string,
  signature: string,
): string | null {
  const digits = phone?.replace(/\D/g, '') ?? ''
  if (!digits) return null
  const firstName = contactName.trim().split(/\s+/)[0] || ''
  const greeting = firstName ? `Hola ${firstName}, ` : 'Hola, '
  const message =
    `${greeting}te escribimos${signature ? ` de ${signature}` : ''} por tu consulta sobre ${productLabel(productType)}. ` +
    `¿Cómo podemos ayudarte?`
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  if (d < 30) return `hace ${d} ${d === 1 ? 'día' : 'días'}`
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}
