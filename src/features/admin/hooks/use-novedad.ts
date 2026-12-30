import { useQuery } from '@tanstack/react-query'
import { MUTATION_KEYS } from '@/lib/query-keys'
import { useAuth } from '../context/auth-context'
import { applyMatterChange, type MatterChange } from '../lib/record-changes'
import { novedadRecord } from '../lib/record-queries'
import { withItsChanges } from '../lib/shown-at-once'
import { usePendingChanges } from './use-pending-changes'

/** One matter of Asuntos pendientes, whatever the list shows. */
export function useNovedad(id: number) {
  const { token } = useAuth()
  const changes = usePendingChanges<MatterChange>(MUTATION_KEYS.matter)

  return useQuery({
    ...novedadRecord(id, token),
    select: matter => withItsChanges(matter, changes, applyMatterChange),
    enabled: !!token,
    // The office works the same matters from several screens.
    staleTime: 0,
  })
}
