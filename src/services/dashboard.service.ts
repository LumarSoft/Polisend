import { apiRequest } from '@/lib/api-client'
import type { DashboardData, DashboardMonthly, DashboardPulse, ZoneDashboardData } from '@/types/api/dashboard'

interface DashboardScope {
  producerCodeId?: number
  phoneNumberId?: number
  codeGroupId?: number
}

function scopeQuery(scope?: DashboardScope): string {
  const params = new URLSearchParams()
  if (scope?.producerCodeId) params.set('producerCodeId', String(scope.producerCodeId))
  if (scope?.phoneNumberId) params.set('phoneNumberId', String(scope.phoneNumberId))
  if (scope?.codeGroupId) params.set('codeGroupId', String(scope.codeGroupId))
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export const dashboardService = {
  get: (token: string, scope?: DashboardScope) =>
    apiRequest<DashboardData>(`/admin/dashboard${scopeQuery(scope)}`, { token }),
  /** How the numbers move: the last 30 days as a trend and against the 30 before. */
  pulse: (token: string, scope?: DashboardScope) =>
    apiRequest<DashboardPulse>(`/admin/dashboard/pulse${scopeQuery(scope)}`, { token }),
  /** Month by month, the running one last. SuperAdmin and Owner only. */
  monthly: (token: string, scope?: DashboardScope) =>
    apiRequest<DashboardMonthly>(`/admin/dashboard/monthly${scopeQuery(scope)}`, { token }),
  /** The Owner's Inicio for a whole zone: every principal of it added up, counts only. */
  zone: (token: string, zoneId: number) =>
    apiRequest<ZoneDashboardData>(`/hierarchy/dashboard?zoneId=${zoneId}`, { token }),
}
