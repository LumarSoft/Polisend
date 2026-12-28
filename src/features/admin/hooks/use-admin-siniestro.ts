import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  adminSiniestrosService,
  type AdminSiniestroDetail,
  type AdminSiniestrosPage,
} from '@/services/siniestros.service'
import { panelIdentityFor } from '@/lib/api-client'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import { useAuth } from '../context/auth-context'
import { inOrder } from '../lib/in-order'
import { applySiniestroChange, type SiniestroChange } from '../lib/record-changes'
import { siniestroRecord } from '../lib/record-queries'
import {
  changesAgain,
  dismissUnsaved,
  keepChange,
  pageWithChanges,
  SHOWN_AT_ONCE,
  toastUnsaved,
  withItsChanges,
} from '../lib/shown-at-once'
import { usePendingChanges } from './use-pending-changes'

export function useAdminSiniestro(id: number | null) {
  const { token } = useAuth()
  const changes = usePendingChanges<SiniestroChange>(MUTATION_KEYS.siniestro)

  return useQuery({
    ...siniestroRecord(id ?? 0, token),
    select: siniestro => withItsChanges(siniestro, changes, applySiniestroChange),
    enabled: !!token && id !== null && Number.isInteger(id) && id > 0,
  })
}

/** Saves a claim. It shows right away, in the record and in the lists. */
export function useSaveSiniestro() {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  const save = useMutation({
    ...SHOWN_AT_ONCE,
    mutationKey: MUTATION_KEYS.siniestro,
    mutationFn: ({ id, data, startedIn }: SiniestroChange) =>
      inOrder(`siniestro-${id}`, () => adminSiniestrosService.update(id, data, token as string, startedIn)),
    onSuccess: async (_saved, change) => {
      dismissUnsaved(`unsaved-siniestro-${change.id}`)
      toast.success('Siniestro actualizado')
      await Promise.all([
        keepChange<AdminSiniestroDetail>(queryClient, QUERY_KEYS.admin.siniestro(change.id), siniestro =>
          applySiniestroChange(siniestro, change),
        ),
        keepChange<AdminSiniestrosPage>(queryClient, QUERY_KEYS.lists.siniestros, page =>
          pageWithChanges(page, [change], applySiniestroChange),
        ),
      ])
    },
    onError: (error, change) =>
      toastUnsaved(
        queryClient,
        { mutationKey: MUTATION_KEYS.siniestro, variables: change, error },
        { id: `unsaved-siniestro-${change.id}`, message: `No se pudo guardar el siniestro #${change.id}` },
      ),
    onSettled: (_saved, _error, change) => {
      if (changesAgain(queryClient, MUTATION_KEYS.siniestro, change)) return
      // The record, plus any list and its counts.
      void queryClient.invalidateQueries({ queryKey: ['admin', 'siniestros'] })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.dashboard })
    },
  })

  return (id: number, data: SiniestroChange['data']) => save.mutate({ id, data, startedIn: panelIdentityFor(token) })
}
