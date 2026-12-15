import { useQuery } from '@tanstack/react-query'
import { overinsuranceService } from '@/services/overinsurance.service'
import { QUERY_KEYS } from '@/lib/query-keys'
import { useAuth } from '../context/auth-context'
import { useTenantQueriesEnabled } from './use-tenant-queries'

/** The report reads every policy in force of the platform: it loads only while its modal is open, and fresh each time. */
const REPORT_OPTIONS = { staleTime: 0, gcTime: 60_000, retry: false } as const

/** «Sobreseguros» of the acting organization; loads only while `open`. */
export function useOverinsurance(open: boolean) {
  const { token } = useAuth()
  const tenant = useTenantQueriesEnabled()

  return useQuery({
    queryKey: QUERY_KEYS.admin.overinsurance,
    queryFn: () => overinsuranceService.organization(token as string),
    enabled: !!token && tenant && open,
    ...REPORT_OPTIONS,
  })
}

/** «Sobreseguros de la zona» of the Owner; loads only while `open`. */
export function useZoneOverinsurance(zoneId: number | null, open: boolean) {
  const { token } = useAuth()

  return useQuery({
    queryKey: QUERY_KEYS.hierarchy.zoneOverinsurance(zoneId ?? 0),
    queryFn: () => overinsuranceService.zone(token as string, zoneId as number),
    enabled: !!token && zoneId !== null && open,
    ...REPORT_OPTIONS,
  })
}
