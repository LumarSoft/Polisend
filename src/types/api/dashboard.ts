export interface RenewalPoint {
  month: string
  label: string
  /** Policies in force today that end in the month. */
  total: number
  /** Of those, the ones whose renewal is already issued. Absent on older APIs. */
  renewed?: number
  /** Premium of the ones still to renew. */
  premium: string
}

/** Part of the late debt by how long ago it was due. */
export interface LateDebtAge {
  key: 'upTo30' | 'from31To90' | 'over90' | 'undated'
  installments: number
  amount: string
}

export interface DashboardKpis {
  /** Clients with at least one policy in force. */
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
  /** Adds up to `kpis.lateDebt`. Empty for a role that sees no amounts; absent on older APIs. */
  lateDebtByAge?: LateDebtAge[]
  renewals: { premiumAtRisk: string; timeline: RenewalPoint[] }
  /** `expiringSoon`: in 30 days; `expiringSoonRenewed` of those are already renewed (absent on older APIs). */
  portfolio: { inForce: number; expiringSoon: number; expiringSoonRenewed?: number; expired: number }
  requestsByStatus: { new: number; contacted: number; closed: number }
  collections: { pending: number; overdue: number; rejected: number }
  claimsByStatus: { pending: number; inProgress: number; resolved: number }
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

/** WhatsApp chats of the last days where the customer wrote, each one counted once. */
export interface PulseChats {
  active: number
  answeredByBot: number
  askedForPerson: number
}

/** `GET /admin/dashboard/pulse`: the trend of the last `days` days and the period against the one before. */
export interface DashboardPulse {
  days: number
  trend: PulseDay[]
  /** Null when the API could not work it out in time. */
  activity: PulseActivity | null
  /** Absent on older APIs. */
  chats?: PulseChats
}

/** One month of «Mes a mes». Null: that month was not recorded, which is not a zero. */
export interface MonthlyPoint {
  /** YYYY-MM */
  month: string
  /** The month in course, up to today. */
  running: boolean
  newPolicies: number | null
  endedPolicies: number | null
  renewedPolicies: number | null
  /** Renewed over ended, in percent. */
  renewalRate: number | null
  claims: number | null
  quotes: number | null
  handoffs: number | null
  /** At the close of the month; null in the running one. */
  policiesInForce: number | null
  /** At the close of the month; null for a role that sees no amounts. */
  lateDebt: string | null
}

/** `GET /admin/dashboard/monthly` (SuperAdmin, Owner): oldest first, the running month last. */
export interface DashboardMonthly {
  months: MonthlyPoint[]
}
