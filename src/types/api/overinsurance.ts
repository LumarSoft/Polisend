/** A vehicle class compared by the overinsurance report. */
export type OverinsuranceKind = 'auto' | 'moto' | 'pickup'

/** A policy insured far above the value of its model and year (GET /admin/sobreseguros, /hierarchy/sobreseguros). */
export interface OverinsuranceRow {
  policyId: number
  clientId: number
  clientName: string
  /** The principal (organization) of the policy. */
  principalName: string
  branchName: string | null
  /** ProducerCode.code */
  producerCode: string | null
  /** ProducerCode.holderName */
  producerName: string | null
  /** The code group (organizer) of the policy's code. */
  groupName: string | null
  organizerCode: string | null
  certificateNumber: string
  /** Triunfo's Articulo */
  article: string | null
  licensePlate: string | null
  kind: OverinsuranceKind
  /** Brand, model and version. */
  vehicle: string
  year: number
  coverage: string | null
  sumInsured: number
  /** Median sum insured of the same model and year. */
  referenceValue: number
  /** 0.31 = 31 % above the reference. */
  difference: number
  /** Policies of the same model and year. */
  groupSize: number
  lastMovement: string
  /** Months between invoices (1, 3, 6, 12). */
  billingPeriod: number | null
  /** YYYY-MM-DD */
  issuedAt: string | null
  /** YYYY-MM-DD */
  validTo: string | null
}

export interface OverinsuranceReport {
  /** ISO date-time */
  generatedAt: string
  /** 0.25 = more than 25 % above */
  threshold: number
  /** Policies with a valid reference. */
  compared: number
  /** Highest difference first. */
  rows: OverinsuranceRow[]
}
