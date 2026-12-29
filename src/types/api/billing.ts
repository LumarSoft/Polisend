/** The panel functions a plan can include or leave out (polisend-api `src/plan-features/plan-features.ts`). */
export type PlanFeatureKey =
  | 'rejection_notices'
  | 'expiry_notices'
  | 'campaign_coverage_upgrade'
  | 'campaign_quote_followup'
  | 'campaign_renewal'
  | 'campaign_winback'
  | 'campaign_cross_sell'
  | 'ai_assistant'
  | 'overinsurance_report'
  | 'opportunity_alerts'

/** Whether a plan (or the organization's plans) includes each function. */
export type PlanFeatures = Record<PlanFeatureKey, boolean>

/** A function of the catalog as the Developer sees it in Planes. */
export interface PlanFeatureInfo {
  key: PlanFeatureKey
  label: string
  description: string
}

/** What the organization's plans include, for the panel to show or lock a function. */
export interface OrganizationFeatures {
  features: PlanFeatures
  /** The cheapest active paid plan that includes each function, or null. */
  availableIn: Record<PlanFeatureKey, string | null>
  /** Functions the plans include but the user's role has off. Missing from an older API. */
  blockedByRole?: PlanFeatureKey[]
}

/** The roles a function can be turned off for, besides the plan (the Developer always has everything). */
export type FeatureRoleName = 'ADMIN' | 'SUPERADMIN'
export type FeatureRoles = Record<FeatureRoleName, boolean>

export interface FeatureRolesResponse {
  roles: Record<PlanFeatureKey, FeatureRoles>
}

/** A plan of the platform's catalog: messages a month. Its price comes only for the DEVELOPER. */
export interface PlanOffer {
  id: number
  name: string
  messages: number
  /** DEVELOPER only: the organizations never see plan prices. */
  priceUsd?: number
  /** The free first-month plan of a new account's number. */
  isTrial: boolean
}

/** A plan of the catalog as the Developer edits it. */
export interface CatalogPlan extends PlanOffer {
  priceUsd: number
  /** Off: the numbers on it keep it, but no number moves to it. */
  isActive: boolean
  sortOrder: number
  /** The functions it includes. Missing from an API older than the plan features. */
  features?: PlanFeatures
}

export interface CatalogResponse {
  /** Messages per block past the largest plan. */
  blockMessages: number
  /** The functions a plan can include. Missing from an API older than the plan features. */
  features?: PlanFeatureInfo[]
  plans: CatalogPlan[]
}

/** The plan a number's month is billed on: a catalog plan, or the largest plus blocks past the catalog. */
export interface BilledPlan {
  /** The catalog plan, or null past the largest one. */
  id: number | null
  name: string
  includedMessages: number
  priceUsd: number
  trial: boolean
  /** Blocks past the largest plan (0 inside the catalog). */
  extraBlocks: number
}

/** A plan as `GET /admin/billing` and `GET /admin/phone-numbers` send it: the price only to the DEVELOPER. */
export type UnpricedPlan<T extends { priceUsd: number }> = Omit<T, 'priceUsd'> & { priceUsd?: number }

/** Where a number stands against its plan's limit this month. */
export interface PlanLimit {
  /** The month's messages reached what the plan includes. */
  reached: boolean
  /** Its assistant is paused this month until someone continues on `nextPlan`. */
  paused: boolean
  /** Someone chose to keep it paused until next month. */
  confirmed: boolean
  pausedAt: string | null
  /** The first day it answers again on its own ("YYYY-MM-01"). */
  resumesOn: string | null
}

/** A number's running month in Facturación. */
export interface BillingNumber {
  id: number
  number: string
  /** The branch the number belongs to, as the office calls it ("27 de Febrero"); absent on older APIs. */
  branchName?: string | null
  isActive: boolean
  responsibleCode: { id: number; code: string; holderName: string | null } | null
  /** The plan the number is on (the SuperAdmin's choice, or the smallest paid plan). */
  assignedPlan: UnpricedPlan<BilledPlan> | null
  /** The plan the month is billed on. */
  plan: UnpricedPlan<BilledPlan>
  /** Past its plan this month, or already moved up on its own this month. */
  upgraded: boolean
  /** When it moved up on its own this month (ISO), or null. */
  movedUpAt: string | null
  messagesUsed: number
  /** Of messagesUsed, the answers of the panel assistant (the rest are WhatsApp messages); absent on older APIs. */
  assistantMessagesUsed?: number
  includedMessages: number
  remainingMessages: number
  percentUsed: number
  /** Where the number goes past this plan: the next of the catalog, or the next block. */
  nextPlan: { name: string; messages: number; priceUsd?: number } | null
  /** DEVELOPER only. The whole plan: the calendar month is always charged whole. */
  billedUsd?: number
  /** Missing from an API older than the plan limit pause. */
  limit?: PlanLimit
  /** When the month's counters last moved (ISO), null before the first message. */
  updatedAt: string | null
}

export interface BillingOverview {
  period: string
  blockMessages: number
  /** The active plans of the catalog. */
  plans: PlanOffer[]
  numbers: BillingNumber[]
  /** DEVELOPER only: what the organization pays this month. */
  totalBilledUsd?: number
}

// ─── Por administrador (SuperAdmin, and an Owner inside a principal) ─────────────

/** A code an Admin was granted, as `GET /admin/billing/by-admin` lists it (`name`: its holder). */
export interface AdminBillingCode {
  id: number
  code: string
  name: string | null
}

/** One Admin of the principal with the numbers billed to its codes. */
export interface AdminBilling {
  userId: number
  name: string | null
  email: string
  codes: AdminBillingCode[]
  /** The numbers whose responsible code it has (a number shows under every Admin that has its code). */
  numbers: BillingNumber[]
}

/** `GET /admin/billing/by-admin?period=YYYY-MM`: the principal's month by Admin, tokens only. */
export interface BillingByAdmin {
  period: string
  admins: AdminBilling[]
  /** The numbers no Admin has the responsible code of: «Sin administrador». */
  unassigned: BillingNumber[]
}

export interface CreatePlanRequest {
  name: string
  messages: number
  priceUsd: number
  isTrial?: boolean
  sortOrder?: number
  features?: Partial<PlanFeatures>
}

export interface UpdatePlanRequest {
  name?: string
  messages?: number
  priceUsd?: number
  isTrial?: boolean
  isActive?: boolean
  sortOrder?: number
  /** Only the functions to change. */
  features?: Partial<PlanFeatures>
}

/**
 * The platform's month (Developer), in tokens and USD: 1 token per message sent, 2 per campaign message. The real cost
 * of Meta and OpenAI is not part of it (decision of 17/11): the cost is Lumarsoft's, per token.
 */
export interface PlatformBillingTotals {
  /** Plan messages consumed: a campaign (marketing) message counts 2 from its start date; every other, 1. */
  messages: number
  /** Messages sent, one each. Missing from an API older than the template weight. */
  sentMessages?: number
  /** Of the messages sent, the templates. Missing from an API older than the template weight. */
  templateMessages?: number
  /** Of the messages sent, the bot's, the office's and the notices (each at `messageCost.messageUsd`). */
  botMessages?: number
  /** Of the messages sent, the campaign ones (each at `messageCost.campaignMessageUsd`). */
  campaignMessages?: number
  /** "Tokens usados": 1 per message sent and 2 per campaign message. */
  settledTokens: number
  /** "Tokens del plan": what the plans of the numbers include. */
  planTokens: number
  billedUsd: number
  /** "Costo Lumarsoft": the tokens at the message and campaign rates; null when the rate is not configured. */
  costUsd: number | null
  /** "Margen de ganancia": billed − cost; null when the cost is unknown. */
  marginUsd: number | null
  /** The margin split as in the settlement (`PARTNER_PROFIT_SHARE`); null when the partner terms are not configured. */
  lumarsoftMarginUsd: number | null
  nicoMarginUsd: number | null
}

export interface PlatformBillingNumber extends PlatformBillingTotals {
  id: number
  number: string
  /** The branch the number belongs to, as the office calls it ("27 de Febrero"); absent on older APIs. */
  branchName?: string | null
  isActive: boolean
  responsibleCode: { code: string; holderName: string | null } | null
  plan: BilledPlan
  assignedPlan: BilledPlan | null
  upgraded: boolean
  /** Its assistant is paused this month for reaching the plan. */
  paused: boolean
}

export interface PlatformBillingOrganization {
  id: number
  name: string
  isActive: boolean
  /** Where it sits today; null without a live zone. Missing from an API older than the zones. */
  zone?: { id: number; name: string } | null
  numbers: PlatformBillingNumber[]
  totals: PlatformBillingTotals
}

/** The month of one zone (or "Sin zona", id null), with its Owners and the sum of its organizations. */
export interface PlatformBillingZone {
  id: number | null
  name: string
  owners: Array<{ id: number; name: string | null; email: string }>
  organizationIds: number[]
  totals: PlatformBillingTotals & { organizations: number }
}

export interface PlatformBilling {
  period: string
  /** Read as frozen on the 1st of the next month. Missing from an API older than the monthly close. */
  closed?: boolean
  closedAt?: string | null
  /** Closed after the 1st of the next month, with the plans of that day. */
  backfilled?: boolean
  /** What a message costs; null when the rate is not configured in the API. Missing from an older API. */
  messageCost?: { messageUsd: number; campaignMessageUsd: number } | null
  organizations: PlatformBillingOrganization[]
  /**
   * The same organizations by zone, ordered by name, "Sin zona" last (a closed month is grouped by today's zones).
   * Missing from an API older than the zones.
   */
  zones?: PlatformBillingZone[]
  totals: PlatformBillingTotals & {
    organizations: number
    activeNumbers: number
    upgradedNumbers: number
    pausedNumbers: number
  }
}

// ─── Liquidación (Developer) ─────────────────────────────────────────────────────

/** How a month splits: the platform's cost per settled token and the partner's share of what is left. */
export interface SettlementTerms {
  costPerMessageUsd: number
  /** 0–1. */
  partnerShare: number
}

export interface SettlementAmounts {
  /** The client's plan consumption (what its plan, bars and limits count); not what the service cost charges. */
  consumedMessages: number
  /** Of the messages sent, the campaign (marketing) ones. Missing on an API older than 2026-11-16. */
  campaignMessages?: number
  /**
   * The tokens the service cost charges: 1 per message sent and 2 per campaign message, in every month. Missing on an
   * API older than 2026-11-16 (read it with settledTokensOf).
   */
  settledTokens?: number
  billedUsd: number
  /** settled tokens × cost per token. */
  serviceCostUsd: number
  /** billed − service cost (negative when a trial costs and bills nothing). */
  remainderUsd: number
  partnerShareUsd: number
  ownerShareUsd: number
  /** The platform's service cost plus its share. */
  ownerTotalUsd: number
}

export interface SettlementNumber extends SettlementAmounts {
  id: number
  number: string
  isActive: boolean
  responsibleCode: { code: string; holderName: string | null } | null
  plan: { name: string; includedMessages: number; priceUsd: number }
  trial: boolean
  firstMonth: boolean
  sentMessages: number
  templateMessages: number
}

export interface SettlementOrganization {
  id: number
  name: string
  isActive: boolean
  numbers: SettlementNumber[]
  totals: SettlementAmounts
}

export interface SettlementMonth {
  period: string
  /** The running month. */
  live: boolean
  closed: boolean
  closedAt: string | null
  backfilled: boolean
  terms: SettlementTerms
  totals: SettlementAmounts & { organizations: number; numbers: number; trialNumbers: number }
  organizations: SettlementOrganization[]
}

export interface SettlementSeriesMonth extends SettlementAmounts {
  period: string
  live: boolean
  closed: boolean
  backfilled: boolean
  activeNumbers: number
  newNumbers: number
  /** In service the month before, not this one. */
  stoppedNumbers: number
}

export interface SettlementSeries {
  to: string
  terms: SettlementTerms
  months: SettlementSeriesMonth[]
}

export interface CloseMonthResult {
  period: string
  alreadyClosed: boolean
  closedNumbers: number
  backfilled: boolean
  closedAt: string | null
}

// ─── Costos reales (Developer) ───────────────────────────────────────────────────

/** Where a number's Meta cost comes from: charged by Meta in USD, Meta's count at list price, or Polisend's record. */
export type MetaCostSource = 'charged' | 'list' | 'recorded'

/** What a number, an organization or the month used and cost. */
export interface RealFigures {
  /** Meta's count (plus today's, recorded by Polisend). */
  metaMessages: number
  /** Written by the API, shown under that count. */
  messagesNote: string
  /** Polisend's count, the one the plan and the settlement use. */
  recordedMessages: number
  campaigns: { messages: number }
  metaCostUsd: number
  botAi: { calls: number; inputTokens: number; cachedInputTokens: number; outputTokens: number; costUsd: number }
  /** The panel assistant's answers drawn from a plan. */
  assistant: { answers: number; costUsd: number }
  /** Meta + the bot's AI + the panel assistant. */
  realCostUsd: number
  settledTokens: number
  billedUsd: number
  /** Costo Lumarsoft as the partner sees it. Null without settlement terms, like every figure below. */
  informedCostUsd: number | null
  /** Informed − real. */
  differenceUsd: number | null
  lumarsoftMarginUsd: number | null
  nicoMarginUsd: number | null
  /** The difference plus Lumarsoft's margin. */
  lumarsoftProfitUsd: number | null
}

export interface RealCostsSource {
  metaSource: MetaCostSource
  /** What Meta charged, in the WhatsApp account's own currency, up to `meta.through`. Null when it does not say. */
  metaCharged: { currency: string; amount: number } | null
  /** Written by the API, shown under the number. */
  usageNote: string
}

/** One line of what the month's cost is made of. The API writes its texts. */
export interface RealCostsConcept {
  key: string
  label: string
  hint: string
  count: number
  realUsd: number
  informedUsd: number | null
}

export interface RealCostsNumber extends RealFigures, RealCostsSource {
  id: number
  number: string
  branchName: string | null
  isActive: boolean
  responsibleCode: { code: string; holderName: string | null } | null
}

export interface RealCostsOrganization {
  id: number
  name: string
  isActive: boolean
  numbers: RealCostsNumber[]
  totals: RealFigures
  /** Assistant answers no plan paid for (Lumarsoft's or an Owner's use): their cost is not recorded. */
  unpricedAnswers: number
}

export interface RealCostsMonth {
  period: string
  live: boolean
  closed: boolean
  informedTokenUsd: number | null
  meta: {
    readAt: string
    /** Meta's count ends here; later messages are the ones Polisend recorded. */
    through: string
    failed: Array<{ wabaId: string; numbers: string[]; error: string }>
  }
  organizations: RealCostsOrganization[]
  /** Numbers the month's dashboard does not list (removed since), whose use was charged all the same. */
  unlistedNumbers: Array<RealFigures & RealCostsSource & { id: number; number: string; organizationName: string }>
  totals: RealFigures & { unpricedAnswers: number }
  concepts: RealCostsConcept[]
}

// ─── Proyección (Developer) ──────────────────────────────────────────────────────

/** What a projection is asked for. Whatever is missing is the average of the reference month. */
export interface ProjectionQuery {
  /** The month the averages come from; without it, the last finished one. */
  period?: string
  clients?: number
  numbersPerClient?: number
  tokensPerNumber?: number
  billedPerNumberUsd?: number
}

export type ProjectionInputs = Required<Omit<ProjectionQuery, 'period'>>

/** A month with that many numbers. */
export interface ProjectedMonth {
  numbers: number
  billedUsd: number
  realCostUsd: number
  partnerUsd: number
  /** What is left for Lumarsoft in the month, and in the first twelve. */
  profitUsd: number
  yearProfitUsd: number
}

/** One line of the projected month. The API writes its texts. */
export interface ProjectionLine {
  key: string
  label: string
  hint: string
  kind: 'income' | 'cost' | 'result'
  perNumberUsd: number
  totalUsd: number
}

export interface Projection {
  /** The month the averages come from, and how many clients and numbers worked in it. */
  reference: { period: string; live: boolean; clients: number; numbers: number }
  /** The averages; the price is the one of the tokens asked for. */
  defaults: ProjectionInputs
  inputs: ProjectionInputs
  month: ProjectedMonth
  lines: ProjectionLine[]
  /** Written by the API; may be empty. */
  note: string
  /** The same month with other amounts of clients. */
  scale: Array<ProjectedMonth & { clients: number }>
}
