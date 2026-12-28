import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/auth-context'
import { clientRecord } from '../lib/record-queries'

export function useAdminClient(id: number | null) {
  const { token } = useAuth()

  return useQuery({
    ...clientRecord(id ?? 0, token),
    enabled: !!token && id !== null,
  })
}
