import type { NovedadItem } from '@/types/api/novedades'
import { inboxConversationHref } from './open-chat'

type Matter = Pick<NovedadItem, 'type' | 'refId'>

/** Where what a matter is about is worked, and what the button that goes there says; null when there is nowhere to go. */
export function matterLink({ type, refId }: Matter): { label: string; href: string } | null {
  switch (type) {
    // The notice says it all, and resolves itself when the outage ends.
    case 'triunfo':
      return null
    case 'handoff':
    case 'baja_poliza':
      return { label: 'Ver chat', href: inboxConversationHref(refId) }
    case 'plan':
      return { label: 'Ver facturación', href: '/admin/facturacion' }
    case 'siniestro':
      return { label: 'Ver detalle', href: `/admin/siniestros?siniestro=${refId}` }
    case 'lead':
      return { label: 'Ver detalle', href: `/admin/solicitudes?kind=lead&id=${refId}` }
    default:
      return { label: 'Ver detalle', href: `/admin/solicitudes?kind=cotizacion&id=${refId}` }
  }
}

/** A matter with no record of its own: it opens itself. The API's notices follow the same rule (matterUrl). */
export function opensItself({ type }: Pick<NovedadItem, 'type'>): boolean {
  return type === 'handoff' || type === 'baja_poliza' || type === 'triunfo'
}
