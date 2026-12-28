import { useMutationState, type MutationKey } from '@tanstack/react-query'

/** What was asked for with these mutations and the API has not answered yet, oldest first. */
export function usePendingChanges<V>(mutationKey: MutationKey): V[] {
  return useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: mutation => mutation.state.variables as V,
  })
}
