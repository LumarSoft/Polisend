import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/lib/query-keys'
import { platformSupportService } from '@/services/support-cases.service'
import type {
  PlatformSupportCaseThread,
  PlatformSupportCasesQuery,
  PostSupportMessageRequest,
} from '@/types/api/support-cases'
import { useAuth } from '../context/auth-context'
import { retryUnlessRefused, SUPPORT_CHAT_MS, SUPPORT_UNREAD_MS, useReadClearsUnread } from './use-support-cases'

/** Every organization's cases: the platform's operator and its partner attend them together. */
export function usePlatformSupportCases(params: PlatformSupportCasesQuery) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.platform.supportCases(params),
    queryFn: () => platformSupportService.list(token as string, params),
    enabled: !!token,
    placeholderData: keepPreviousData,
    refetchInterval: 5_000,
    staleTime: 0,
  })
}

/** Cases with something nobody of the platform read: the menu's count. */
export function usePlatformSupportUnread(enabled: boolean) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.platform.supportUnread,
    queryFn: () => platformSupportService.unreadCount(token as string),
    enabled: !!token && enabled,
    refetchInterval: SUPPORT_UNREAD_MS,
  })
}

/** How much the assistant attended this month before the team. */
export function useSupportAssistantStats() {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.platform.supportAssistantStats,
    queryFn: () => platformSupportService.assistantStats(token as string),
    enabled: !!token,
    refetchInterval: 60_000,
  })
}

const TEAM_COUNTS = [QUERY_KEYS.platform.supportUnread, QUERY_KEYS.platform.supportCasesAll]

export function usePlatformSupportCase(id: number) {
  const { token } = useAuth()
  const query = useQuery({
    queryKey: QUERY_KEYS.platform.supportCase(id),
    queryFn: () => platformSupportService.get(token as string, id),
    enabled: !!token,
    refetchInterval: SUPPORT_CHAT_MS,
    staleTime: 0,
    retry: retryUnlessRefused,
  })
  useReadClearsUnread(query.data?.messages.length, TEAM_COUNTS)
  return query
}

export function useReplyAsTeam(id: number) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = QUERY_KEYS.platform.supportCase(id)
  return useMutation({
    mutationFn: (data: PostSupportMessageRequest) => platformSupportService.reply(token as string, id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })
}

export function useCloseAsTeam(id: number) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = QUERY_KEYS.platform.supportCase(id)
  return useMutation({
    mutationFn: () => platformSupportService.close(token as string, id),
    onSuccess: async closed => {
      queryClient.setQueryData<PlatformSupportCaseThread>(queryKey, current => current && { ...current, ...closed })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.platform.supportCasesAll }),
      ])
    },
  })
}

/**
 * What the person let the platform see, live while it is on screen. It is kept nowhere once it leaves the screen: the
 * permission may end at any moment.
 */
export function useSharedData(caseId: number, shareId: number) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.platform.supportShare(caseId, shareId),
    queryFn: () => platformSupportService.shared(token as string, caseId, shareId),
    enabled: !!token,
    refetchInterval: 10_000,
    staleTime: 0,
    gcTime: 0,
    retry: retryUnlessRefused,
  })
}

/** The messages of a shared chat, as fast as the office's Whatsapp shows them. */
export function useSharedChatMessages(caseId: number, shareId: number) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.platform.supportShareMessages(caseId, shareId),
    queryFn: () => platformSupportService.sharedMessages(token as string, caseId, shareId),
    enabled: !!token,
    refetchInterval: SUPPORT_CHAT_MS,
    staleTime: 0,
    gcTime: 0,
    retry: retryUnlessRefused,
  })
}
