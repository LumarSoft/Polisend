import type { TemplatesAccount } from '@/types/api/templates'

/** The Mantine colours the templates screen paints Meta's statuses and qualities with. */
export type TemplateColor = 'green' | 'yellow' | 'red' | 'gray'

/** Meta's status of a template (or MISSING), said for the owner, with its badge colour. */
export function templateStatus(status: string): { label: string; color: TemplateColor } {
  switch (status) {
    case 'APPROVED':
      return { label: 'Aprobada', color: 'green' }
    case 'PENDING':
      return { label: 'En revisión', color: 'yellow' }
    case 'IN_APPEAL':
      return { label: 'En apelación', color: 'yellow' }
    case 'REJECTED':
      return { label: 'Rechazada', color: 'red' }
    case 'PAUSED':
      return { label: 'Pausada', color: 'red' }
    case 'DISABLED':
      return { label: 'Desactivada', color: 'red' }
    case 'MISSING':
      return { label: 'Falta en esta cuenta', color: 'red' }
    default:
      return { label: status, color: 'gray' }
  }
}

const CATEGORIES: Record<string, string> = {
  UTILITY: 'Utilidad',
  MARKETING: 'Marketing',
  AUTHENTICATION: 'Autenticación',
}

export function categoryLabel(category: string | null): string {
  return category ? (CATEGORIES[category] ?? category) : '—'
}

const QUALITY: Record<string, { label: string; color: TemplateColor }> = {
  GREEN: { label: 'Calidad alta', color: 'green' },
  YELLOW: { label: 'Calidad media', color: 'yellow' },
  RED: { label: 'Calidad baja', color: 'red' },
}

/** The quality Meta gives a number or a template; "sin datos" until enough was sent to tell. */
export function qualityOf(quality: string | null): { label: string; color: TemplateColor } {
  return (quality && QUALITY[quality]) || { label: 'Calidad sin datos', color: 'gray' }
}

const LIMITS: Record<string, string> = {
  TIER_50: '50',
  TIER_250: '250',
  TIER_1K: '1.000',
  TIER_2K: '2.000',
  TIER_10K: '10.000',
  TIER_100K: '100.000',
}

/** How many people a day the number may start a chat with. */
export function messagingLimitLabel(tier: string | null): string | null {
  if (!tier) return null
  if (tier === 'TIER_UNLIMITED') return 'Sin límite de chats nuevos por día'
  return LIMITS[tier] ? `Hasta ${LIMITS[tier]} chats nuevos por día` : tier
}

/** A template the platform needs that the account lacks or Meta has not approved. */
export function needsAttention(account: TemplatesAccount): number {
  return account.templates.filter(t => t.inUse && t.status !== 'APPROVED').length
}
