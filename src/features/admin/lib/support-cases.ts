import type { SupportShareInput, SupportShareKind, SupportTopic } from '@/types/api/support-cases'

/** The lists somebody picks what to show from. Solicitudes holds two kinds of request. */
export type SupportPickList = 'chats' | 'solicitudes' | 'asegurados' | 'siniestros'

/** Something picked to show, with the name it has on screen. */
export interface PickedShare extends SupportShareInput {
  label: string
}

/** The topics, with the words of the API's mails. `list` is where what it is about would be. */
export const SUPPORT_TOPICS: { value: SupportTopic; label: string; list?: SupportPickList }[] = [
  { value: 'CHAT', label: 'Un chat de Whatsapp', list: 'chats' },
  // What the assistant quoted is in its chat.
  { value: 'QUOTE', label: 'Una cotización', list: 'chats' },
  { value: 'CLIENT', label: 'Un asegurado o su póliza', list: 'asegurados' },
  { value: 'CLAIM', label: 'Un siniestro', list: 'siniestros' },
  { value: 'NUMBER', label: 'Números y conexión de Whatsapp' },
  { value: 'BILLING', label: 'Plan y facturación' },
  { value: 'ACCOUNT', label: 'Usuarios y accesos' },
  { value: 'OTHER', label: 'Otra consulta' },
]

export function topicLabel(topic: SupportTopic): string {
  return SUPPORT_TOPICS.find(option => option.value === topic)?.label ?? 'Consulta'
}

export const SHARE_KIND_LABEL: Record<SupportShareKind, string> = {
  CHAT: 'Chat de Whatsapp',
  LEAD: 'Solicitud',
  QUOTE_REQUEST: 'Solicitud',
  CLIENT: 'Asegurado',
  CLAIM: 'Siniestro',
}

/** The API's limits. */
export const MAX_SUPPORT_TEXT = 5000
export const MAX_SUPPORT_SHARES = 5
export const MAX_SUPPORT_FILES = 3
export const SUPPORT_FILE_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,application/pdf'
const MAX_FILE_SIZE = 5 * 1024 * 1024

/** Why the API would refuse a file, said before sending it; null when it is fine. */
export function supportFileProblem(file: File): string | null {
  if (!SUPPORT_FILE_ACCEPT.split(',').includes(file.type)) return 'Solo fotos (JPG, PNG, WebP, HEIC) o PDF.'
  if (file.size > MAX_FILE_SIZE) return 'Pesa más de 5 MB.'
  return null
}

/** How the API's paths are written: what does not fit is not sent. */
const SCREEN_PATH = /^\/admin[a-z0-9/-]{0,110}$/i

/** The screen a case is opened from, without its query: that may name a client. */
export function supportScreen(pathname: string): string | undefined {
  return SCREEN_PATH.test(pathname) ? pathname : undefined
}

export const isSameShare = (a: SupportShareInput, b: SupportShareInput) => a.kind === b.kind && a.refId === b.refId
