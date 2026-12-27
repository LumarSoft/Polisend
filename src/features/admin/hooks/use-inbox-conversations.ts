import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { inboxService } from '@/services/inbox.service'
import { QUERY_KEYS } from '@/lib/query-keys'
import type { ScopeFilterValue } from '../components/scope-filter'
import { useAuth } from '../context/auth-context'

export function useInboxConversations(status?: string, search?: string, scope?: ScopeFilterValue, enabled = true) {
  const { token } = useAuth()

  return useQuery({
    queryKey: QUERY_KEYS.inbox.conversations(status, search, scope),
    queryFn: () => inboxService.listConversations(token as string, status, search, scope),
    enabled: !!token && enabled,
    // Re-read on every visit: the global 5-min staleTime would open Whatsapp on
    // the copy kept from the last one until the next poll.
    staleTime: 0,
    refetchInterval: 5_000,
    // Keep inbox alerts alive while the admin is working in another browser tab.
    refetchIntervalInBackground: true,
    // While a search or a filter loads, the list and the chat being answered stay where they are.
    placeholderData: keepPreviousData,
  })
}
