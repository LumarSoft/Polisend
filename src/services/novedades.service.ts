import { apiRequest, type PanelIdentity } from '@/lib/api-client'
import type {
  NovedadesPage,
  NovedadesQuery,
  NovedadesStats,
  NovedadItem,
  NovedadType,
  MatterCategory,
  MatterStatus,
} from '@/types/api/novedades'

function buildQuery(params: NovedadesQuery): string {
  const search = new URLSearchParams()
  if (params.category) search.set('category', params.category)
  if (params.status) search.set('status', params.status)
  if (params.actionable) search.set('actionable', 'true')
  if (params.since) search.set('since', params.since)
  if (params.type) search.set('type', params.type)
  if (params.unread) search.set('unread', 'true')
  if (params.search?.trim()) search.set('search', params.search.trim())
  if (params.clientId) search.set('clientId', String(params.clientId))
  if (params.paymentProof) search.set('paymentProof', 'true')
  if (params.producerCodeId) search.set('producerCodeId', String(params.producerCodeId))
  if (params.phoneNumberId) search.set('phoneNumberId', String(params.phoneNumberId))
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

export const novedadesService = {
  list: (params: NovedadesQuery, token: string) =>
    apiRequest<NovedadesPage>(`/admin/novedades${buildQuery(params)}`, { token }),
  get: (id: number, token: string) => apiRequest<NovedadItem>(`/admin/novedades/${id}`, { token }),
  stats: (token: string, scope: NovedadesQuery = {}) =>
    apiRequest<NovedadesStats>(`/admin/novedades/stats${buildQuery(scope)}`, { token }),
  visit: (token: string) =>
    apiRequest<{ previousVisitAt: string | null }>('/admin/novedades/visit', { method: 'POST', token }),
  /** `startedIn`, here and in markRead: a change that waits for the one before it (see api-client.ts). */
  updateMatter: (
    id: number,
    changes: { category?: MatterCategory; status?: MatterStatus },
    token: string,
    startedIn: PanelIdentity,
  ) => apiRequest<NovedadItem>(`/admin/novedades/${id}/matter`, { method: 'PATCH', token, body: changes, startedIn }),
  clearAll: (token: string) => apiRequest<{ clearedCount: number }>('/admin/novedades', { method: 'DELETE', token }),
  markRead: (id: number, token: string, startedIn: PanelIdentity) =>
    apiRequest<NovedadItem>(`/admin/novedades/${id}/read`, { method: 'PATCH', token, startedIn }),
  markAllRead: (type: NovedadType | undefined, token: string) =>
    apiRequest<{ updated: number }>(`/admin/novedades/read-all${type ? `?type=${type}` : ''}`, {
      method: 'PATCH',
      token,
    }),
}
