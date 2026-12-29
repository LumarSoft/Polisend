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
import type { SupportConsultation } from '@/types/api/support-cases'

interface SendOptions {
  signal?: AbortSignal
  /** The question got there: from here on it is saved, whatever happens to its answer. */
  onAccepted?: () => void
}

/** What a chat with the assistant needs, under the path it lives in: the assistant's own or the support chat's. */
const chatUnder = (path: string) => ({
  conversation(token: string, id: number): Promise<AssistantConversation> {
    return apiRequest<AssistantConversation>(`${path}/conversations/${id}`, { token })
  },

  /** Asks a question; the answer arrives piece by piece through `onEvent`. */
  send(
    token: string,
    body: SendAssistantMessageRequest,
    onEvent: (event: AssistantStreamEvent) => void,
    options: SendOptions = {},
  ): Promise<void> {
    return apiStream<AssistantStreamEvent>(`${path}/messages`, { token, body, ...options }, onEvent)
  },

  /** A photo or PDF for the next question: the API shrinks it, reads it and keeps it for the conversation. */
  upload(token: string, file: File): Promise<AssistantAttachment> {
    const body = new FormData()
    body.append('file', file)
    return apiRequest<AssistantAttachment>(`${path}/attachments`, { method: 'POST', token, body })
  },

  /** Runs a change the assistant prepared, with the person's own permissions. */
  confirm(token: string, actionId: number): Promise<ConfirmAssistantActionResponse> {
    return apiRequest<ConfirmAssistantActionResponse>(`${path}/actions/${actionId}/confirm`, { method: 'POST', token })
  },

  cancel(token: string, actionId: number): Promise<AssistantAction> {
    return apiRequest<AssistantAction>(`${path}/actions/${actionId}/cancel`, { method: 'POST', token })
  },
})

export const assistantService = {
  ...chatUnder('/admin/assistant'),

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

  remove(token: string, id: number): Promise<{ deleted: true }> {
    return apiRequest<{ deleted: true }>(`/admin/assistant/conversations/${id}`, { method: 'DELETE', token })
  },

  /** The person started writing a question: the API gets the model ready so the answer starts sooner. */
  warm(token: string, page: SendAssistantMessageRequest['page']): Promise<void> {
    return apiRequest<void>('/admin/assistant/warm', { method: 'POST', token, body: { page } })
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
}

/**
 * The support chat's first answer: a **consultation**. It draws nothing from the plan and needs no assistant in it; what
 * it does not solve becomes a case (`supportCasesService.open` with its id).
 */
export const supportAssistantService = {
  ...chatUnder('/admin/support-assistant'),

  /** The ones that did not become a case. */
  consultations(token: string): Promise<SupportConsultation[]> {
    return apiRequest<SupportConsultation[]>('/admin/support-assistant/conversations', { token })
  },

  /** «Se resolvió». */
  resolve(token: string, id: number): Promise<SupportConsultation> {
    return apiRequest<SupportConsultation>(`/admin/support-assistant/conversations/${id}/resolve`, {
      method: 'POST',
      token,
    })
  },
}
