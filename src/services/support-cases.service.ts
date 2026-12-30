import { apiRequest } from '@/lib/api-client'
import type { InboxMessage } from '@/types/api/inbox'
import type {
  OpenSupportCaseRequest,
  PlatformSupportCase,
  PlatformSupportCaseThread,
  PlatformSupportCasesPage,
  PlatformSupportCasesQuery,
  PlatformSupportMessage,
  PostSupportMessageRequest,
  SupportAssistantStats,
  SupportCase,
  SupportCaseThread,
  SupportMessage,
  SupportShareInput,
  SupportSharedData,
} from '@/types/api/support-cases'

/** Multipart, for the files. */
function messageForm({ content, files }: PostSupportMessageRequest): FormData {
  const form = new FormData()
  if (content) form.set('content', content)
  files.forEach(file => form.append('files', file, file.name))
  return form
}

function caseForm({ consultationId, topic, screen, shares, ...message }: OpenSupportCaseRequest): FormData {
  const form = messageForm(message)
  if (consultationId) form.set('consultationId', String(consultationId))
  if (topic) form.set('topic', topic)
  if (screen) form.set('screen', screen)
  shares.forEach(({ kind, refId }, index) => {
    form.set(`shares[${index}][kind]`, kind)
    form.set(`shares[${index}][refId]`, String(refId))
  })
  return form
}

/** The support chat as whoever asks for help uses it: only its own cases. */
export const supportCasesService = {
  list: (token: string) => apiRequest<SupportCase[]>('/admin/support-cases', { token }),
  unreadCount: (token: string) => apiRequest<{ count: number }>('/admin/support-cases/unread-count', { token }),
  /** Reading the case marks its answers as read. */
  get: (token: string, id: number) => apiRequest<SupportCaseThread>(`/admin/support-cases/${id}`, { token }),
  open: (token: string, data: OpenSupportCaseRequest) =>
    apiRequest<SupportCase>('/admin/support-cases', { method: 'POST', token, body: caseForm(data) }),
  /** Writing in a closed case opens it again. */
  reply: (token: string, id: number, data: PostSupportMessageRequest) =>
    apiRequest<SupportMessage>(`/admin/support-cases/${id}/messages`, {
      method: 'POST',
      token,
      body: messageForm(data),
    }),
  share: (token: string, id: number, data: SupportShareInput) =>
    apiRequest<SupportCase>(`/admin/support-cases/${id}/shares`, { method: 'POST', token, body: data }),
  endShare: (token: string, id: number, shareId: number) =>
    apiRequest<SupportCase>(`/admin/support-cases/${id}/shares/${shareId}`, { method: 'DELETE', token }),
  close: (token: string, id: number) =>
    apiRequest<SupportCase>(`/admin/support-cases/${id}/close`, { method: 'POST', token }),
}

function casesQuery({ status, search, page, pageSize }: PlatformSupportCasesQuery): string {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (search?.trim()) params.set('search', search.trim())
  if (page) params.set('page', String(page))
  if (pageSize) params.set('pageSize', String(pageSize))
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** The same chats as the platform attends them: every organization's. */
export const platformSupportService = {
  list: (token: string, params: PlatformSupportCasesQuery) =>
    apiRequest<PlatformSupportCasesPage>(`/platform/support-cases${casesQuery(params)}`, { token }),
  unreadCount: (token: string) => apiRequest<{ count: number }>('/platform/support-cases/unread-count', { token }),
  assistantStats: (token: string) =>
    apiRequest<SupportAssistantStats>('/platform/support-cases/assistant-stats', { token }),
  get: (token: string, id: number) => apiRequest<PlatformSupportCaseThread>(`/platform/support-cases/${id}`, { token }),
  reply: (token: string, id: number, data: PostSupportMessageRequest) =>
    apiRequest<PlatformSupportMessage>(`/platform/support-cases/${id}/messages`, {
      method: 'POST',
      token,
      body: messageForm(data),
    }),
  close: (token: string, id: number) =>
    apiRequest<PlatformSupportCase>(`/platform/support-cases/${id}/close`, { method: 'POST', token }),
  /** What the person let us see, while the permission lasts (403 SUPPORT_SHARE_ENDED after). */
  shared: (token: string, caseId: number, shareId: number) =>
    apiRequest<SupportSharedData>(`/platform/support-cases/${caseId}/shares/${shareId}`, { token }),
  sharedMessages: (token: string, caseId: number, shareId: number) =>
    apiRequest<InboxMessage[]>(`/platform/support-cases/${caseId}/shares/${shareId}/messages`, { token }),
}
