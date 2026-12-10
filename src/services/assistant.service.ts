import { apiRequest, apiStream } from '@/lib/api-client'
import type {
  AssistantAction,
  AssistantAttachment,
  AssistantConversation,
  AssistantConversationSummary,
  AssistantFeedback,
  AssistantStreamEvent,
  ConfirmAssistantActionResponse,
  SendAssistantMessageRequest,
} from '@/types/api/assistant'

export const assistantService = {
  /** The person's latest conversations, the most recent first. */
  conversations(token: string): Promise<AssistantConversationSummary[]> {
    return apiRequest<AssistantConversationSummary[]>('/admin/assistant/conversations', { token })
  },

  /**
   * What the greeting calls the person: the name the assistant calls them by, null when the account is named
   * after a branch, a town, an area or the organization («Buen día, Pueblo» for Pueblo Esther).
   */
  greeting(token: string): Promise<{ firstName: string | null }> {
    return apiRequest<{ firstName: string | null }>('/admin/assistant/greeting', { token })
  },

  conversation(token: string, id: number): Promise<AssistantConversation> {
    return apiRequest<AssistantConversation>(`/admin/assistant/conversations/${id}`, { token })
  },

  remove(token: string, id: number): Promise<{ deleted: true }> {
    return apiRequest<{ deleted: true }>(`/admin/assistant/conversations/${id}`, { method: 'DELETE', token })
  },

  /** Asks a question; the answer arrives piece by piece through `onEvent`. */
  send(
    token: string,
    body: SendAssistantMessageRequest,
    onEvent: (event: AssistantStreamEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    return apiStream<AssistantStreamEvent>('/admin/assistant/messages', { token, body, signal }, onEvent)
  },

  /** A photo or PDF for the next question: the API shrinks it, reads it and keeps it for the conversation. */
  upload(token: string, file: File): Promise<AssistantAttachment> {
    const body = new FormData()
    body.append('file', file)
    return apiRequest<AssistantAttachment>('/admin/assistant/attachments', { method: 'POST', token, body })
  },

  /** The person started writing a question: the API gets the model ready so the answer starts sooner. */
  warm(token: string, page: SendAssistantMessageRequest['page']): Promise<void> {
    return apiRequest<void>('/admin/assistant/warm', { method: 'POST', token, body: { page } })
  },

  /** Runs a change the assistant prepared, with the person's own permissions. */
  confirm(token: string, actionId: number): Promise<ConfirmAssistantActionResponse> {
    return apiRequest<ConfirmAssistantActionResponse>(`/admin/assistant/actions/${actionId}/confirm`, {
      method: 'POST',
      token,
    })
  },

  /** 👍 or 👎 on an answer, with an optional comment; rating it again replaces it. */
  rate(
    token: string,
    messageId: number,
    body: { rating: AssistantFeedback; comment?: string },
  ): Promise<{ id: number; feedback: AssistantFeedback }> {
    return apiRequest<{ id: number; feedback: AssistantFeedback }>(`/admin/assistant/messages/${messageId}/feedback`, {
      method: 'POST',
      token,
      body,
    })
  },

  cancel(token: string, actionId: number): Promise<AssistantAction> {
    return apiRequest<AssistantAction>(`/admin/assistant/actions/${actionId}/cancel`, { method: 'POST', token })
  },
}
