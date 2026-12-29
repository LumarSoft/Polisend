import type { AssistantConversationSummary, AssistantVisual } from './assistant'
import type { AdminRole } from './auth'
import type { AdminClientDetail } from './clients'
import type { InboxConversation } from './inbox'
import type { CotizacionCoverageView, SolicitudDetail } from './solicitudes'
import type { AdminSiniestroDetail } from '@/services/siniestros.service'

/** What a case is about. Optional when opening one: without it, OTHER. */
export type SupportTopic = 'CHAT' | 'QUOTE' | 'CLIENT' | 'CLAIM' | 'NUMBER' | 'BILLING' | 'ACCOUNT' | 'OTHER'

/** What a person may let the platform see in a case. LEAD and QUOTE_REQUEST are the two kinds of Solicitudes. */
export type SupportShareKind = 'CHAT' | 'LEAD' | 'QUOTE_REQUEST' | 'CLIENT' | 'CLAIM'

export type SupportCaseStatus = 'OPEN' | 'CLOSED'

/** Who wrote: whoever opened the case, the platform, or the assistant that answered before it. */
export type SupportSide = 'CUSTOMER' | 'TEAM' | 'ASSISTANT'

/** What the assistant answered in the support chat and nobody passed to the team. */
export interface SupportConsultation extends AssistantConversationSummary {
  /** When the person said it was solved. */
  resolvedAt: string | null
}

/** A thing to share: `refId` is its id by `kind`. */
export interface SupportShareInput {
  kind: SupportShareKind
  refId: number
}

/** A permission given in a case; `endedAt` once it was taken back or the case was closed. */
export interface SupportShare {
  id: number
  kind: SupportShareKind
  label: string
  createdAt: string
  endedAt: string | null
}

export interface SupportCase {
  id: number
  topic: SupportTopic
  status: SupportCaseStatus
  /** The start of the first message. */
  subject: string
  createdAt: string
  lastMessageAt: string
  closedAt: string | null
  shares: SupportShare[]
  organization: { id: number; name: string }
  /** Messages of the other side not read yet. */
  unread: number
}

export interface SupportAttachment {
  id: number
  kind: 'image' | 'pdf'
  name: string
  size: number
  /** Relative to the API and signed: it goes through `apiAssetUrl`. */
  url: string
}

export interface SupportMessage {
  id: number
  /**
   * Besides what is written, the thread tells what happened: a permission given or ended, the case closed or reopened,
   * and where the team came in (what is before HANDED_OVER was talked over with the assistant).
   */
  kind: 'TEXT' | 'SHARE_GRANTED' | 'SHARE_ENDED' | 'CLOSED' | 'REOPENED' | 'HANDED_OVER'
  side: SupportSide
  /** The text, or what a permission was about. The assistant's has its own light markdown (`AssistantReply`). */
  content: string
  /** The charts and tables of an answer of the assistant. */
  visuals: AssistantVisual[]
  createdAt: string
  attachments: SupportAttachment[]
}

export interface SupportCaseThread extends SupportCase {
  messages: SupportMessage[]
}

export interface OpenSupportCaseRequest {
  /** What to pass on of what was asked to the assistant: the case starts with that chat. */
  consultationId?: number
  /** May be empty with a consultation. */
  content: string
  topic?: SupportTopic
  /** The panel's path it is opened from, without its query. */
  screen?: string
  shares: SupportShareInput[]
  files: File[]
}

export interface PostSupportMessageRequest {
  content: string
  files: File[]
}

// ─── The platform's side (/platform/support-cases) ────────────────────────────

export interface PlatformSupportCase extends SupportCase {
  screen: string | null
  /** The chat with the assistant in a few lines; null when there was none, or while it is being written. */
  summary: string | null
  user: { id: number; name: string | null; email: string; role: AdminRole }
  /** The latest thing written; `files` is how many it carried. */
  lastMessage: { side: SupportSide; content: string; files: number } | null
}

export interface PlatformSupportMessage extends SupportMessage {
  /** Null for the assistant's. */
  author: { id: number; name: string | null; role: AdminRole } | null
}

export interface PlatformSupportCaseThread extends PlatformSupportCase {
  messages: PlatformSupportMessage[]
}

export interface PlatformSupportCasesQuery {
  status?: SupportCaseStatus
  search?: string
  page?: number
  pageSize?: number
}

export interface PlatformSupportCasesPage {
  data: PlatformSupportCase[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  /** Whatever the state asked for, for the tabs. */
  counts: { open: number; closed: number }
}

/** What the assistant attended in the support chat this month, in every organization: never what was said. */
export interface SupportAssistantStats {
  answered: number
  resolved: number
  passed: number
}

/** A quote with exactly what was sent to the insurer: where a wrong model shows. */
export interface SupportQuote {
  id: number
  quoteNumber: number
  vehicleType: string
  /** The vehicle as the customer was told, when it was kept. */
  vehicleLabel: string | null
  brandCode: string
  modelCode: string
  manufactureYear: number
  postalCode: number
  /** Null when the quote did not record it. */
  hasGnc: boolean | null
  isZeroKm: boolean | null
  createdAt: string
  coverages: CotizacionCoverageView[]
}

/** What was shared, as the platform reads it while the permission lasts. */
export type SupportSharedData =
  | { kind: 'CHAT'; label: string; conversation: InboxConversation; quotes: SupportQuote[] }
  | { kind: 'LEAD' | 'QUOTE_REQUEST'; label: string; request: SolicitudDetail; quotes: SupportQuote[] }
  | { kind: 'CLIENT'; label: string; client: AdminClientDetail }
  | { kind: 'CLAIM'; label: string; claim: AdminSiniestroDetail }
