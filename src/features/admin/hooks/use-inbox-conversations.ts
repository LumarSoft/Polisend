import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { inboxService } from '@/services/inbox.service'
import { MUTATION_KEYS, QUERY_KEYS } from '@/lib/query-keys'
import type { ScopeFilterValue } from '../components/scope-filter'
import { useAuth } from '../context/auth-context'
import { applyAttendChange, type AttendChange } from '../lib/inbox-attend'
import { withChanges } from '../lib/shown-at-once'
import { usePendingChanges } from './use-pending-changes'

export function useInboxConversations(status?: string, search?: string, scope?: ScopeFilterValue, enabled = true) {
  const { token } = useAuth()
  const attending = usePendingChanges<AttendChange>(MUTATION_KEYS.inboxAttend)

  return useQuery({
    queryKey: QUERY_KEYS.inbox.conversations(status, search, scope),
    queryFn: () => inboxService.listConversations(token as string, status, search, scope),
    select: conversations => withChanges(conversations, attending, applyAttendChange),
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
