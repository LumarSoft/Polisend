import { apiRequest, type PanelIdentity } from '@/lib/api-client'
import type { InboxMessage } from '@/types/api/inbox'
import type {
  SolicitudDetail,
  SolicitudesPage,
  SolicitudesQuery,
  SolicitudKind,
  UpdateSolicitudRequest,
} from '@/types/api/solicitudes'

function buildQuery(params: SolicitudesQuery): string {
  const search = new URLSearchParams()
  if (params.status) search.set('status', params.status)
  if (params.productType) search.set('productType', params.productType)
  if (params.kind) search.set('kind', params.kind)
  if (params.search?.trim()) search.set('search', params.search.trim())
  if (params.producerCodeId) search.set('producerCodeId', String(params.producerCodeId))
  if (params.phoneNumberId) search.set('phoneNumberId', String(params.phoneNumberId))
  if (params.page) search.set('page', String(params.page))
  if (params.pageSize) search.set('pageSize', String(params.pageSize))
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

export const solicitudesService = {
  list: (params: SolicitudesQuery, token: string) =>
    apiRequest<SolicitudesPage>(`/admin/solicitudes${buildQuery(params)}`, { token }),

  get: (kind: SolicitudKind, id: number, token: string) =>
    apiRequest<SolicitudDetail>(`/admin/solicitudes/${kind}/${id}`, { token }),

  /** The chat behind the solicitud, read-only (does not mark it as read in the inbox). */
  messages: (kind: SolicitudKind, id: number, token: string) =>
    apiRequest<InboxMessage[]>(`/admin/solicitudes/${kind}/${id}/messages`, { token }),

  /** `startedIn`: a change that waits for the one before it (see api-client.ts). */
  update: (kind: SolicitudKind, id: number, data: UpdateSolicitudRequest, token: string, startedIn: PanelIdentity) =>
    apiRequest<{ ok: boolean }>(`/admin/solicitudes/${kind}/${id}`, { method: 'PATCH', token, body: data, startedIn }),
}
