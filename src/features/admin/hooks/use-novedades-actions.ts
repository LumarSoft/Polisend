import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { novedadesService } from '@/services/novedades.service'
import { panelIdentityFor } from '@/lib/api-client'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import type { MatterCategory, MatterStatus, NovedadesPage, NovedadItem, NovedadType } from '@/types/api/novedades'
import { useAuth } from '../context/auth-context'
import { inOrder } from '../lib/in-order'
import { applyMatterChange, type MatterChange } from '../lib/record-changes'
import { changesAgain, keepChange, pageWithChanges, SHOWN_AT_ONCE } from '../lib/shown-at-once'

export function useNovedadesActions() {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'novedades'] })
  }

  const clearAll = useMutation({
    mutationFn: () => novedadesService.clearAll(token as string),
    onSuccess: invalidate,
  })

  // Reading a matter, or changing its category or state: it shows right away, in the list (useNovedades) and in the
  // matter itself (useNovedad).
  const matterChange = useMutation({
    ...SHOWN_AT_ONCE,
    mutationKey: MUTATION_KEYS.matter,
    mutationFn: ({ id, data: { readAt, ...changes }, startedIn }: MatterChange) =>
      inOrder(`matter-${id}`, () =>
        readAt
          ? novedadesService.markRead(id, token as string, startedIn)
          : novedadesService.updateMatter(id, changes, token as string, startedIn),
      ),
    onSuccess: (_matter, change) =>
      Promise.all([
        keepChange<NovedadItem>(queryClient, QUERY_KEYS.admin.novedad(change.id), matter =>
          applyMatterChange(matter, change),
        ),
        keepChange<NovedadesPage>(queryClient, QUERY_KEYS.lists.novedades, page =>
          pageWithChanges(page, [change], applyMatterChange),
        ),
      ]),
    onError: (_error, { title, data }) =>
      toast.error(data.readAt ? `No se pudo marcar como leído «${title}»` : `No se pudo actualizar «${title}»`),
    onSettled: (_matter, _error, change) => {
      // A quote request has the same state in Solicitudes.
      if (!change.data.readAt) void queryClient.invalidateQueries({ queryKey: ['admin', 'solicitudes'] })
      if (!changesAgain(queryClient, MUTATION_KEYS.matter, change)) invalidate()
    },
  })
  const change = ({ id, title }: NovedadItem, data: MatterChange['data']) =>
    matterChange.mutate({ id, title, data, startedIn: panelIdentityFor(token) })

  const markAllRead = useMutation({
    mutationFn: (type: NovedadType | undefined) => novedadesService.markAllRead(type, token as string),
    onSuccess: invalidate,
  })

  return {
    markRead: (matter: NovedadItem) => change(matter, { readAt: new Date().toISOString() }),
    updateMatter: (matter: NovedadItem, changes: { category: MatterCategory } | { status: MatterStatus }) =>
      change(matter, changes),
    markAllRead,
    clearAll,
  }
}
