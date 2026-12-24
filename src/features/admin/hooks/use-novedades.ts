import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { novedadesService } from '@/services/novedades.service'
import { QUERY_KEYS } from '@/lib/query-keys'
import type { NovedadesQuery } from '@/types/api/novedades'
import { useAuth } from '../context/auth-context'

export function useNovedades(params: NovedadesQuery, enabled = true) {
  const { token } = useAuth()

  return useQuery({
    queryKey: QUERY_KEYS.admin.novedades(params),
    queryFn: () => novedadesService.list(params, token as string),
    enabled: !!token && enabled,
    // A matter the sidebar already counts is in the list on arrival: the list is
    // re-read on every visit (the global 5-min staleTime would show the copy kept
    // from the last one until the next poll).
    staleTime: 0,
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    placeholderData: keepPreviousData,
  })
}
