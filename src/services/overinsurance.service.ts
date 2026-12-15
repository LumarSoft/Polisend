import { apiRequest } from '@/lib/api-client'
import type { OverinsuranceReport } from '@/types/api/overinsurance'

export const overinsuranceService = {
  /** The acting organization's policies insured far above their model and year. */
  organization(token: string): Promise<OverinsuranceReport> {
    return apiRequest<OverinsuranceReport>('/admin/sobreseguros', { token })
  },

  /** The same for every principal of one of the Owner's zones. */
  zone(token: string, zoneId: number): Promise<OverinsuranceReport> {
    return apiRequest<OverinsuranceReport>(`/hierarchy/sobreseguros?zoneId=${zoneId}`, { token })
  },
}
