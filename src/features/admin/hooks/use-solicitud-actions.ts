import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { solicitudesService } from '@/services/solicitudes.service'
import { panelIdentityFor } from '@/lib/api-client'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import type { SolicitudDetail, SolicitudesPage } from '@/types/api/solicitudes'
import { useAuth } from '../context/auth-context'
import { inOrder } from '../lib/in-order'
import { applySolicitudChange, type SolicitudChange } from '../lib/record-changes'
import {
  changesAgain,
  dismissUnsaved,
  keepChange,
  pageWithChanges,
  SHOWN_AT_ONCE,
  toastUnsaved,
} from '../lib/shown-at-once'

const noticeId = ({ kind, id }: SolicitudChange) => `unsaved-solicitud-${kind}-${id}` as const

/** Saves a solicitud. It shows right away, in the list and in its detail, so the dialog can close. */
export function useSaveSolicitud() {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  const save = useMutation({
    ...SHOWN_AT_ONCE,
    mutationKey: MUTATION_KEYS.solicitud,
    mutationFn: ({ kind, id, data, startedIn }: SolicitudChange) =>
      inOrder(`solicitud-${kind}-${id}`, () => solicitudesService.update(kind, id, data, token as string, startedIn)),
    onSuccess: async (_result, change) => {
      dismissUnsaved(noticeId(change))
      toast.success('Solicitud actualizada')
      await Promise.all([
        keepChange<SolicitudesPage>(queryClient, QUERY_KEYS.lists.solicitudes, page =>
          pageWithChanges(page, [change], applySolicitudChange),
        ),
        keepChange<SolicitudDetail>(queryClient, QUERY_KEYS.admin.solicitud(change.kind, change.id), solicitud =>
          applySolicitudChange(solicitud, change),
        ),
      ])
    },
    onError: (error, change) =>
      toastUnsaved(
        queryClient,
        { mutationKey: MUTATION_KEYS.solicitud, variables: change, error },
        { id: noticeId(change), message: `No se pudo guardar la solicitud de ${change.contactName}` },
      ),
    onSettled: (_result, _error, change) => {
      if (changesAgain(queryClient, MUTATION_KEYS.solicitud, change)) return
      void queryClient.invalidateQueries({ queryKey: ['admin', 'solicitudes'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', 'novedades'] })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.dashboard })
    },
  })

  return (change: Omit<SolicitudChange, 'startedIn'>) => save.mutate({ ...change, startedIn: panelIdentityFor(token) })
}
