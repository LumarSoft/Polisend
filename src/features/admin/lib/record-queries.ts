import { queryOptions } from '@tanstack/react-query'
import { adminClientsService } from '@/services/admin-clients.service'
import { novedadesService } from '@/services/novedades.service'
import { adminSiniestrosService } from '@/services/siniestros.service'
import { solicitudesService } from '@/services/solicitudes.service'
import { ApiError } from '@/lib/api-client'
import { QUERY_KEYS } from '@/lib/query-keys'
import type { SolicitudKind } from '@/types/api/solicitudes'

// How each record is read: by its dialog, and before that by what opens it (`useRecordPrefetch`).
// Never a chat: reading its messages marks them as read for the whole office.

export function clientRecord(id: number, token: string | null) {
  return queryOptions({
    queryKey: QUERY_KEYS.admin.client(id),
    queryFn: () => adminClientsService.get(id, token as string),
    retry: 3,
  })
}

/** Not when the API already said there is none, or none for this person. */
const retryUnlessRefused = (failureCount: number, error: Error) =>
  !(error instanceof ApiError && [400, 401, 403, 404].includes(error.status)) && failureCount < 2

export function siniestroRecord(id: number, token: string | null) {
  return queryOptions({
    queryKey: QUERY_KEYS.admin.siniestro(id),
    queryFn: () => adminSiniestrosService.get(id, token as string),
    retry: retryUnlessRefused,
  })
}

export function novedadRecord(id: number, token: string | null) {
  return queryOptions({
    queryKey: QUERY_KEYS.admin.novedad(id),
    queryFn: () => novedadesService.get(id, token as string),
    retry: retryUnlessRefused,
  })
}

export function solicitudRecord(kind: SolicitudKind, id: number, token: string | null) {
  return queryOptions({
    queryKey: QUERY_KEYS.admin.solicitud(kind, id),
    queryFn: () => solicitudesService.get(kind, id, token as string),
    retry: 3,
  })
}
