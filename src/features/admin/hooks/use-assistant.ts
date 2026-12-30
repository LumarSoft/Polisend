import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api-client'
import { QUERY_KEYS } from '@/lib/query-keys'
import { assistantService } from '@/services/assistant.service'
import type {
  AssistantAction,
  AssistantAttachment,
  AssistantConversation,
  AssistantFeedback,
  AssistantMessage,
  AssistantStep,
  AssistantVisual,
  SendAssistantMessageRequest,
} from '@/types/api/assistant'
import { useAuth } from '../context/auth-context'
import { useActingPrincipal } from '../context/acting-principal-context'
import { useProfile } from './use-profile'

/** The answer being written, shown until it is saved and read back. */
export interface LiveTurn {
  question: string
  /** The photos and PDFs that went with it. */
  attachments: AssistantAttachment[]
  text: string
  steps: AssistantStep[]
  actions: AssistantAction[]
  /** Charts and tables drawn from what its tools returned. */
  visuals: AssistantVisual[]
  streaming: boolean
  /** Why it stopped short: the API's message, or null when the person stopped it. */
  error: string | null
  stopped: boolean
}

/** Which chat with the assistant: its own, or the support chat's first answer. */
export interface AssistantChannel {
  service: Pick<typeof assistantService, 'conversation' | 'send' | 'confirm' | 'cancel'>
  listKey: QueryKey
  conversationKey: (id: number) => QueryKey
  /** A reload goes back to the conversation that was open. */
  resumes: boolean
}

const ASSISTANT: AssistantChannel = {
  service: assistantService,
  listKey: QUERY_KEYS.admin.assistantConversations,
  conversationKey: QUERY_KEYS.admin.assistantConversation,
  resumes: true,
}

/** The model keeps the prompt ready for 5 minutes after a warm-up or a question: a little less, to be safe. */
const WARM_EVERY_MS = 4 * 60_000

/** Per user and, for an Owner, per acting principal: the API keeps a conversation per user and principal. */
const currentKey = (scope: string) => `assistant:current:${scope}`

/** The conversation open in this tab, per user (and principal), so a reload goes back to it. */
function readCurrent(conversationScope: string | null): number | null {
  if (conversationScope === null) return null
  try {
    const id = Number(sessionStorage.getItem(currentKey(conversationScope)))
    return Number.isInteger(id) && id > 0 ? id : null
  } catch {
    return null
  }
}

function writeCurrent(conversationScope: string, id: number | null) {
  try {
    if (id) sessionStorage.setItem(currentKey(conversationScope), String(id))
    else sessionStorage.removeItem(currentKey(conversationScope))
  } catch {
    // Storage blocked: the open conversation just does not survive a reload (it stays in the history).
  }
}

export function assistantErrorText(error: unknown): string {
  return error instanceof ApiError && error.status !== 401
    ? error.message
    : 'No se pudo hablar con el asistente. Probá de nuevo en un rato.'
}

function upsertStep(steps: AssistantStep[], step: AssistantStep): AssistantStep[] {
  return steps.some(s => s.id === step.id) ? steps.map(s => (s.id === step.id ? step : s)) : [...steps, step]
}

function withAction(conversation: AssistantConversation | undefined, action: AssistantAction) {
  if (!conversation) return conversation
  return {
    ...conversation,
    messages: conversation.messages.map(m =>
      m.actions.some(a => a.id === action.id)
        ? { ...m, actions: m.actions.map(a => (a.id === action.id ? action : a)) }
        : m,
    ),
  }
}

/** The saved messages, without a trailing question the answer being written already shows. */
function settledMessages(messages: AssistantMessage[], live: LiveTurn | null): AssistantMessage[] {
  const last = messages.at(-1)
  return live && last?.role === 'user' && last.content === live.question ? messages.slice(0, -1) : messages
}

/**
 * The conversation with the AI assistant: saved in the API per person, the
 * answer streamed as it is written (with the steps it takes and the changes it
 * proposes), and the panel's screens refreshed when a change is confirmed.
 */
export function useAssistant(
  page: SendAssistantMessageRequest['page'],
  enabled = true,
  { service, listKey, conversationKey, resumes }: AssistantChannel = ASSISTANT,
) {
  const { token } = useAuth()
  const { data: profile } = useProfile()
  const { actingPrincipalId } = useActingPrincipal()
  const queryClient = useQueryClient()
  const conversationScope = profile
    ? actingPrincipalId !== null
      ? `${profile.id}:${actingPrincipalId}`
      : String(profile.id)
    : null
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [live, setLive] = useState<LiveTurn | null>(null)
  const [busyActions, setBusyActions] = useState<number[]>([])
  const abortRef = useRef<AbortController | null>(null)
  // When the prompt last went to the model, by a warm-up or a question.
  const warmedAt = useRef(0)

  // Whoever signs in gets their own conversation back (never another user's).
  if (conversationScope !== loadedFor) {
    setLoadedFor(conversationScope)
    setConversationId(resumes ? readCurrent(conversationScope) : null)
    setLive(null)
  }

  useEffect(() => {
    if (!resumes || conversationScope === null || loadedFor !== conversationScope) return
    writeCurrent(conversationScope, conversationId)
  }, [resumes, conversationScope, loadedFor, conversationId])

  const conversation = useQuery({
    queryKey: conversationKey(conversationId ?? 0),
    queryFn: () => service.conversation(token as string, conversationId as number),
    enabled: enabled && !!token && conversationId !== null,
    staleTime: 60_000,
  })

  // A conversation that is gone (deleted, or old enough to be cleaned up): start a new one.
  if (conversationId !== null && conversation.error instanceof ApiError && conversation.error.status === 404) {
    setConversationId(null)
  }

  const streaming = live?.streaming ?? false

  /**
   * Asks, and once the answer ended says why the question never got there (null when it did). `onAccepted`: it did, and
   * it is saved whatever happens to its answer.
   */
  const send = async (
    text: string,
    attachments: AssistantAttachment[] = [],
    onAccepted?: () => void,
  ): Promise<Error | null> => {
    const question = text.trim()
    if ((!question && !attachments.length) || streaming || !token) return null
    // The question itself gets the model ready: no warm-up for the next few minutes.
    warmedAt.current = Date.now()
    const controller = new AbortController()
    abortRef.current = controller
    setLive({
      question,
      attachments,
      text: '',
      steps: [],
      actions: [],
      visuals: [],
      streaming: true,
      error: null,
      stopped: false,
    })

    let id = conversationId
    let answer: AssistantMessage | null = null
    let failure: string | null = null
    let refused: Error | null = null
    let accepted = false
    try {
      await service.send(
        token,
        {
          ...(id ? { conversationId: id } : {}),
          content: question,
          page,
          ...(attachments.length ? { attachments: attachments.map(file => file.id) } : {}),
        },
        event => {
          switch (event.event) {
            case 'conversation':
              id = event.data.id
              queryClient.setQueryData<AssistantConversation>(conversationKey(id), {
                id,
                title: event.data.title,
                messages: [],
              })
              setConversationId(id)
              void queryClient.invalidateQueries({ queryKey: listKey })
              break
            case 'step':
              setLive(l => l && { ...l, steps: upsertStep(l.steps, event.data) })
              break
            case 'delta':
              setLive(l => l && { ...l, text: l.text + event.data.text })
              break
            case 'action':
              setLive(l => l && { ...l, actions: [...l.actions, event.data] })
              break
            case 'visual':
              setLive(l => l && { ...l, visuals: [...l.visuals, event.data] })
              break
            case 'done':
              answer = event.data.message
              break
            case 'error':
              failure = event.data.message
              break
          }
        },
        {
          signal: controller.signal,
          onAccepted: () => {
            accepted = true
            onAccepted?.()
          },
        },
      )
    } catch (error) {
      if (!accepted) refused = error instanceof Error ? error : new Error(String(error))
      if (controller.signal.aborted) {
        setLive(l => l && { ...l, streaming: false, stopped: true })
        return refused
      }
      failure = assistantErrorText(error)
    } finally {
      if (abortRef.current === controller) abortRef.current = null
    }

    const saved: AssistantMessage | null = answer
    if (!saved || id === null) {
      setLive(l => l && { ...l, streaming: false, error: failure ?? 'El asistente no pudo responder. Probá de nuevo.' })
      return refused
    }
    // The answer joins the saved conversation right away; a refetch brings the question's real id.
    const key = conversationKey(id)
    queryClient.setQueryData<AssistantConversation>(key, old => {
      const base = settledMessages(old?.messages ?? [], { question } as LiveTurn)
      const asked: AssistantMessage = {
        id: -Date.now(),
        role: 'user',
        content: question,
        steps: [],
        actions: [],
        attachments,
        createdAt: new Date().toISOString(),
      }
      return {
        id: id as number,
        title: old?.title ?? (question || 'Archivo adjunto'),
        messages: [...base, asked, saved],
      }
    })
    setLive(null)
    void queryClient.invalidateQueries({ queryKey: key })
    void queryClient.invalidateQueries({ queryKey: listKey })
    return null
  }

  /**
   * Gets the model ready while the person writes, so the first answer after a pause starts sooner. Called when a
   * question is started (typed, filled in by a suggestion, a file added), never on opening the panel or moving
   * around: each warm-up writes the whole prompt to the model's cache, and the panel is often opened only to read an
   * answer or confirm a card. At most once while the cache lasts; a question keeps it ready by itself.
   */
  const warm = () => {
    if (!enabled || !token || Date.now() - warmedAt.current < WARM_EVERY_MS) return
    warmedAt.current = Date.now()
    assistantService.warm(token, page).catch(() => {
      // Only a head start: the question works the same without it.
      warmedAt.current = 0
    })
  }

  /** Stops the answer being written (the API stops too and saves nothing). */
  const stop = () => abortRef.current?.abort()

  /** Asks the last question again, after an error. */
  const retry = () => {
    if (live && !live.streaming) void send(live.question, live.attachments)
  }

  const updateAction = (action: AssistantAction) => {
    if (conversationId !== null) {
      queryClient.setQueryData<AssistantConversation>(conversationKey(conversationId), old => withAction(old, action))
    }
    setLive(l => l && { ...l, actions: l.actions.map(a => (a.id === action.id ? action : a)) })
  }

  const settle = (actionId: number) => setBusyActions(ids => ids.filter(id => id !== actionId))

  const confirm = useMutation({
    mutationFn: (actionId: number) => service.confirm(token as string, actionId),
    onMutate: actionId => setBusyActions(ids => [...ids, actionId]),
    onSuccess: ({ action, refresh }) => {
      updateAction(action)
      for (const tag of refresh) void queryClient.invalidateQueries({ queryKey: ['admin', tag] })
      if (action.status === 'confirmed') toast.success(action.summary ?? 'Listo.')
    },
    onError: error => {
      toast.error(assistantErrorText(error))
      // It may have expired or run in another tab: show the card as it is now.
      if (conversationId !== null) {
        void queryClient.invalidateQueries({ queryKey: conversationKey(conversationId) })
      }
    },
    onSettled: (_data, _error, actionId) => settle(actionId),
  })

  const cancel = useMutation({
    mutationFn: (actionId: number) => service.cancel(token as string, actionId),
    onMutate: actionId => setBusyActions(ids => [...ids, actionId]),
    onSuccess: updateAction,
    onError: error => toast.error(assistantErrorText(error)),
    onSettled: (_data, _error, actionId) => settle(actionId),
  })

  /** Goes to another conversation, or to a new one: the answer being written in this one stops. */
  const open = (id: number | null) => {
    stop()
    setConversationId(id)
    setLive(null)
  }

  /** 👍 / 👎: shown at once, saved behind; a failure puts it back. */
  const rate = useMutation({
    mutationFn: ({ messageId, rating, comment }: { messageId: number; rating: AssistantFeedback; comment?: string }) =>
      assistantService.rate(token as string, messageId, { rating, ...(comment ? { comment } : {}) }),
    onMutate: async ({ messageId, rating }) => {
      if (conversationId === null) return undefined
      const key = QUERY_KEYS.admin.assistantConversation(conversationId)
      // A refetch already on its way (the one after an answer, or on window focus) would land
      // after this and show the answer as unrated again.
      await queryClient.cancelQueries({ queryKey: key })
      const before = queryClient.getQueryData<AssistantConversation>(key)
      queryClient.setQueryData<AssistantConversation>(
        key,
        old =>
          old && { ...old, messages: old.messages.map(m => (m.id === messageId ? { ...m, feedback: rating } : m)) },
      )
      return { key, before }
    },
    onError: (error, _vars, context) => {
      if (context?.before) queryClient.setQueryData(context.key, context.before)
      toast.error(assistantErrorText(error))
    },
  })

  /** Asks again the question an answer replied to: a new answer below, the old one stays. */
  const regenerate = (answerId: number) => {
    const messages = conversation.data?.messages ?? []
    const at = messages.findIndex(m => m.id === answerId)
    const question = messages
      .slice(0, at)
      .reverse()
      .find(m => m.role === 'user')
    if (question) void send(question.content, question.attachments ?? [])
  }

  const remove = useMutation({
    mutationFn: (id: number) => assistantService.remove(token as string, id),
    onSuccess: (_data, id) => {
      if (id === conversationId) open(null)
      queryClient.removeQueries({ queryKey: QUERY_KEYS.admin.assistantConversation(id) })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.assistantConversations })
    },
    onError: error => toast.error(assistantErrorText(error)),
  })

  return {
    conversationId,
    title: conversation.data?.title ?? null,
    /** Of the support chat's: the person said it was solved. */
    resolved: !live && !!conversation.data?.resolvedAt,
    messages: settledMessages(conversation.data?.messages ?? [], live),
    loading: conversation.isLoading && conversationId !== null,
    /** It could not be loaded. */
    failed: conversation.isError && !conversation.data,
    reload: () => void conversation.refetch(),
    live,
    streaming,
    send,
    warm,
    stop,
    retry,
    confirm: (actionId: number) => confirm.mutate(actionId),
    cancel: (actionId: number) => cancel.mutate(actionId),
    rate: (messageId: number, rating: AssistantFeedback, comment?: string) =>
      rate.mutate({ messageId, rating, comment }),
    regenerate,
    busyActions,
    open,
    remove: (id: number) => remove.mutate(id),
  }
}

export type AssistantState = ReturnType<typeof useAssistant>

/** The person's past conversations, only while the history is open. */
export function useAssistantHistory(enabled: boolean) {
  const { token } = useAuth()
  return useQuery({
    queryKey: QUERY_KEYS.admin.assistantConversations,
    queryFn: () => assistantService.conversations(token as string),
    enabled: enabled && !!token,
    staleTime: 30_000,
  })
}

/**
 * The name the greeting calls the person by, as the API decides it (undefined while it is asked, null for an account
 * that is not a person's): the first word of the account's name greeted Pueblo Esther «Buen día, Pueblo».
 */
export function useAssistantGreetingName(): string | null | undefined {
  const { token } = useAuth()
  const { data, isPending } = useQuery({
    queryKey: QUERY_KEYS.admin.assistantGreeting,
    queryFn: () => assistantService.greeting(token as string),
    enabled: !!token,
    staleTime: 5 * 60_000,
    // Without it the greeting goes without a name: not worth seconds of retries.
    retry: false,
  })
  return isPending ? undefined : (data?.firstName ?? null)
}
