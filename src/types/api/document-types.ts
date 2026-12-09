/**
 * A policy document the bot can send by chat (Triunfo's PDFs: Mercosur card,
 * coverage certificate, payment receipt, coupon book, policy, clauses).
 * The organization only chooses which ones the bot sends.
 */
export interface DocumentType {
  code: string
  name: string
  isActive: boolean
}
