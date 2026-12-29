export interface RenewalPoint {
  month: string
  label: string
  total: number
  premium: string
}

export interface DashboardKpis {
  insuredClients: number
  newRequests: number
  overdueInstallments: number
  totalDebt: string
  /** The late part of the debt (overdue and rejected cuotas). Absent on older APIs. */
  lateDebt?: string
  openClaims: number
}

export interface DashboardData {
  kpis: DashboardKpis
  renewals: { premiumAtRisk: string; timeline: RenewalPoint[] }
  portfolio: { inForce: number; expiringSoon: number; expired: number }
  requestsByStatus: { new: number; contacted: number; closed: number }
  collections: { pending: number; overdue: number; rejected: number }
  claimsByStatus: { pending: number; inProgress: number; resolved: number }
  /**
   * The bot this month (Argentina): chats with a message, requests for a person, the chats it handled alone and that
   * share in percent (null without chats). Absent on older APIs.
   */
  bot?: { conversations: number; handoffs: number; handledByBot: number; rate: number | null }
}

/** `GET /hierarchy/dashboard?zoneId=` (Owner): the dashboard of every principal of a zone added up, counts only. */
export type ZoneDashboardData = DashboardData & { principals: number }

/** What the cartera had at the close of one day (the nightly picture), added up over the codes in scope. */
export interface PulseDay {
  day: string
  policiesInForce: number
  premiumInForce: string
  lateCount: number
  lateAmount: string
  debtAmount: string
  claimsOpen: number
}

/** A number of the period next to the same number of the period before; null when it could not be read. */
export interface PulseFigure {
  current: number | null
  previous: number | null
}

export interface PulseActivity {
  /** dd/mm/aaaa, both included. */
  from: string
  to: string
  newPolicies: PulseFigure
  endedPolicies: PulseFigure
  renewedPolicies: PulseFigure
  renewalRate: PulseFigure
  requests: PulseFigure
  closedRequests: PulseFigure
  closeRate: PulseFigure
  conversations: PulseFigure
  handoffs: PulseFigure
}

/** `GET /admin/dashboard/pulse`: the trend of the last `days` days and the period against the one before. */
export interface DashboardPulse {
  days: number
  trend: PulseDay[]
  /** Null when the API could not work it out in time. */
  activity: PulseActivity | null
}
