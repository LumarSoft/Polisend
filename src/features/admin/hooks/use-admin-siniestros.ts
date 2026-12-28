import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { adminSiniestrosService, type AdminSiniestrosQuery } from '@/services/siniestros.service'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import { useAuth } from '../context/auth-context'
import { applySiniestroChange, type SiniestroChange } from '../lib/record-changes'
import { pageWithChanges } from '../lib/shown-at-once'
import { usePendingChanges } from './use-pending-changes'

export function useAdminSiniestros(params: AdminSiniestrosQuery, enabled = true) {
  const { token } = useAuth()
  const changes = usePendingChanges<SiniestroChange>(MUTATION_KEYS.siniestro)

  return useQuery({
    queryKey: QUERY_KEYS.admin.siniestros(params),
    queryFn: () => adminSiniestrosService.list(params, token as string),
    select: page => pageWithChanges(page, changes, applySiniestroChange),
    enabled: !!token && enabled,
    placeholderData: keepPreviousData,
  })
}
