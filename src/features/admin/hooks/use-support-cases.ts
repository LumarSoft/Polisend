import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { supportAssistantService } from '@/services/assistant.service'
import { adminClientsService } from '@/services/admin-clients.service'
import { inboxService } from '@/services/inbox.service'
import { adminSiniestrosService } from '@/services/siniestros.service'
import { solicitudesService } from '@/services/solicitudes.service'
import { supportCasesService } from '@/services/support-cases.service'
import { ApiError } from '@/lib/api-client'
import { QUERY_KEYS } from '@/lib/query-keys'
import type {
  OpenSupportCaseRequest,
  PostSupportMessageRequest,
  SupportCaseThread,
  SupportShareInput,
} from '@/types/api/support-cases'
import { useAuth } from '../context/auth-context'
import type { PickedShare, SupportPickList } from '../lib/support-cases'
import { contactDisplayName, formatPhone } from '../lib/inbox-contact'
import { productLabel } from '../lib/solicitudes-ui'
import { formatOccurredDate, tipoLabel } from '../lib/siniestros-ui'

/** An open chat follows the other side like Whatsapp does. */
export const SUPPORT_CHAT_MS = 3_000
/** The dots of the button and the menu, on every screen. */
export const SUPPORT_UNREAD_MS = 20_000

/** The person's own cases, the latest first. */
export function useSupportCases(enabled = true) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.supportCases,
    queryFn: () => supportCasesService.list(token as string),
    enabled: !!token && enabled,
    refetchInterval: 10_000,
    // Its answers count from when they arrive, not from five minutes later.
    staleTime: 0,
  })
}

/** What the assistant answered and did not become a case, the latest first. */
export function useSupportConsultations(enabled: boolean) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.supportConsultations,
    queryFn: () => supportAssistantService.consultations(token as string),
    enabled: !!token && enabled,
    staleTime: 30_000,
  })
}

/** Cases with an answer not read yet. */
export function useSupportUnread(enabled = true) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.supportUnread,
    queryFn: () => supportCasesService.unreadCount(token as string),
    enabled: !!token && enabled,
    refetchInterval: SUPPORT_UNREAD_MS,
  })
}

/**
 * Reading a thread clears its unread count in the API: whatever counts it asks again when the thread brings something
 * new, so the dot goes away at once.
 */
export function useReadClearsUnread(messageCount: number | undefined, keys: readonly QueryKey[]) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (messageCount === undefined) return
    keys.forEach(queryKey => void queryClient.invalidateQueries({ queryKey }))
  }, [queryClient, messageCount, keys])
}

const OWN_COUNTS = [QUERY_KEYS.admin.supportUnread, QUERY_KEYS.admin.supportCases]

/** A refusal (a case or a permission that is not there) will not change by asking again. */
export const retryUnlessRefused = (failures: number, error: Error) =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failures < 2

/** One of its cases with its messages, live while it is on screen. */
export function useSupportCase(id: number) {
  const { token } = useAuth()
  const query = useQuery({
    queryKey: QUERY_KEYS.admin.supportCase(id),
    queryFn: () => supportCasesService.get(token as string, id),
    enabled: !!token,
    refetchInterval: SUPPORT_CHAT_MS,
    staleTime: 0,
    retry: retryUnlessRefused,
  })
  useReadClearsUnread(query.data?.messages.length, OWN_COUNTS)
  return query
}

export function useOpenSupportCase() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: OpenSupportCaseRequest) => supportCasesService.open(token as string, data),
    // A consultation passed on is a case from now on.
    onSuccess: () =>
      Promise.all(
        [QUERY_KEYS.admin.supportCases, QUERY_KEYS.admin.supportConsultations].map(queryKey =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  })
}

export function useReplySupportCase(id: number) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = QUERY_KEYS.admin.supportCase(id)
  return useMutation({
    mutationFn: (data: PostSupportMessageRequest) => supportCasesService.reply(token as string, id, data),
    // Until it is in the thread, the message is still being sent.
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })
}

/** The answer of a change is the case as it is now, without its messages: the thread brings what it says about it. */
function useCaseChange<T>(
  id: number,
  change: (token: string, input: T) => Promise<Omit<SupportCaseThread, 'messages'>>,
) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const queryKey = QUERY_KEYS.admin.supportCase(id)
  return useMutation({
    mutationFn: (input: T) => change(token as string, input),
    onSuccess: async changed => {
      queryClient.setQueryData<SupportCaseThread>(queryKey, current => current && { ...current, ...changed })
      await queryClient.invalidateQueries({ queryKey })
    },
  })
}

/** Lets the platform see one more thing. */
export const useShareInCase = (id: number) =>
  useCaseChange<SupportShareInput>(id, (token, { kind, refId }) =>
    supportCasesService.share(token, id, { kind, refId }),
  )

/** Takes a permission back. */
export const useEndSupportShare = (id: number) =>
  useCaseChange<number>(id, (token, shareId) => supportCasesService.endShare(token, id, shareId))

export const useCloseSupportCase = (id: number) =>
  useCaseChange<void>(id, token => supportCasesService.close(token, id))

/** A row of the lists to pick from. */
export interface ShareOption extends PickedShare {
  detail: string
}

const PICK_ROWS = 8

/** What the person sees in its own panel, to point at: the same lists, with the same limits, as its screens. */
async function pickOptions(list: SupportPickList, search: string, token: string): Promise<ShareOption[]> {
  switch (list) {
    case 'chats': {
      const chats = await inboxService.listConversations(token, undefined, search)
      return chats.slice(0, PICK_ROWS).map(chat => ({
        kind: 'CHAT',
        refId: chat.id,
        label: contactDisplayName(chat),
        detail: formatPhone(chat.waId),
      }))
    }
    case 'solicitudes': {
      const { data } = await solicitudesService.list({ search, pageSize: PICK_ROWS }, token)
      return data.map(request => ({
        kind: request.kind === 'lead' ? 'LEAD' : 'QUOTE_REQUEST',
        refId: request.id,
        label: request.contactName,
        detail: productLabel(request.productType),
      }))
    }
    case 'asegurados': {
      const { data } = await adminClientsService.list({ search, pageSize: PICK_ROWS }, token)
      return data.map(client => ({
        kind: 'CLIENT',
        refId: client.id,
        label: [client.lastName, client.firstName].filter(Boolean).join(', '),
        detail: `DNI ${client.dni}`,
      }))
    }
    case 'siniestros': {
      const { data } = await adminSiniestrosService.list({ search, pageSize: PICK_ROWS }, token)
      return data.map(claim => ({
        kind: 'CLAIM',
        refId: claim.id,
        label: [claim.client.lastName, claim.client.firstName].filter(Boolean).join(', '),
        detail: `${tipoLabel(claim.type)} · ${formatOccurredDate(claim.occurredAt)}`,
      }))
    }
  }
}

export function useShareOptions(list: SupportPickList, search: string) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.supportPick(list, search),
    queryFn: () => pickOptions(list, search, token as string),
    enabled: !!token,
    placeholderData: (previous, query) => (query?.queryKey[3] === list ? previous : undefined),
    staleTime: 30_000,
  })
}
