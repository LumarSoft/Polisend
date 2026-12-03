import { apiDownload, apiRequest } from '@/lib/api-client'
import type {
  AdminClientContactPhone,
  AdminClientDetail,
  AdminClientsPage,
  AdminClientsQuery,
  AdminClientsStats,
  AdminPolizaDocumento,
} from '@/types/api/clients'

function buildListQuery(params: AdminClientsQuery): string {
  const search = new URLSearchParams()
  if (params.search?.trim()) search.set('search', params.search.trim())
  if (params.riskType) search.set('riskType', params.riskType)
  if (params.status) search.set('status', params.status)
  if (params.sort) search.set('sort', params.sort)
  if (params.producerCodeId) search.set('producerCodeId', String(params.producerCodeId))
  if (params.phoneNumberId) search.set('phoneNumberId', String(params.phoneNumberId))
  if (params.codeGroupId) search.set('codeGroupId', String(params.codeGroupId))
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

export const adminClientsService = {
  list: (params: AdminClientsQuery, token: string) =>
    apiRequest<AdminClientsPage>(`/admin/clients${buildListQuery(params)}`, { token }),
  /** The KPIs follow the list's section filter. */
  stats: (token: string, scope: { producerCodeId?: number; phoneNumberId?: number; codeGroupId?: number } = {}) =>
    apiRequest<AdminClientsStats>(`/admin/clients/stats${buildListQuery(scope)}`, { token }),
  get: (id: number, token: string) => apiRequest<AdminClientDetail>(`/admin/clients/${id}`, { token }),
  /** Saves the contact phone the office loads in the client's file; `null` removes it. Triunfo's stays as it is. */
  updateContactPhone: (id: number, contactPhone: string | null, token: string) =>
    apiRequest<AdminClientContactPhone>(`/admin/clients/${id}/contact-phone`, {
      method: 'PATCH',
      token,
      body: { contactPhone },
    }),
  // Documents Triunfo has for one policy, fetched live by the API.
  documentos: (clientId: number, polizaId: number, token: string) =>
    apiRequest<AdminPolizaDocumento[]>(`/admin/clients/${clientId}/polizas/${polizaId}/documentos`, { token }),
  downloadDocumento: (clientId: number, polizaId: number, code: string, token: string) =>
    apiDownload(`/admin/clients/${clientId}/polizas/${polizaId}/documentos/${code}`, token),
}
