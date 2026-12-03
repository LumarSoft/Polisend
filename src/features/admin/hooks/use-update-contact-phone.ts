import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminClientsService } from '@/services/admin-clients.service'
import { QUERY_KEYS } from '@/lib/query-keys'
import { useAuth } from '../context/auth-context'

/**
 * Saves or removes a client's contact phone. Every list that offers to write to the client shows the one to contact
 * them on, so they are all read again.
 */
export function useUpdateContactPhone(clientId: number) {
  const { token } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (contactPhone: string | null) =>
      adminClientsService.updateContactPhone(clientId, contactPhone, token as string),
    onSuccess: () =>
      Promise.all(QUERY_KEYS.admin.clientPhoneViews.map(queryKey => queryClient.invalidateQueries({ queryKey }))),
  })
}
